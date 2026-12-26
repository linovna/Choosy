"""Everyone has a ranking of their own: those that several people made are divided between them.

Each member gets the duels they played, in the ranking of this music they already had, or in a new one. What people who
left or deleted their account played is erased: it no longer counts for anyone. Nothing of a hidden ranking shows
afterwards. The way back brings the table, not the groups.

Revision ID: 20261226_0026
Revises: 20261226_0025
Create Date: 2026-12-26
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Mapping
from typing import Any

import sqlalchemy as sa

from alembic import op

revision = "20261226_0026"
down_revision = "20261226_0025"
branch_labels = None
depends_on = None

# Written out here, like the tables: the models and the services will change, not this step.
ANSWERS = {"A+": 2, "A": 1, "D": 0, "B": -1, "B+": -2}
SKIPPED = "S"
PLACED, GOLD, PLATINUM, DIAMOND = 5, 5, 10, 20
PODIUM_FROM = 0.4
LAST_SWEEPS = 30


def _table(name: str, **columns: Any) -> sa.TableClause:
    return sa.table(name, *(sa.column(column, type_) for column, type_ in columns.items()))


MOMENT = sa.DateTime(timezone=True)
COPIED = {
    "album_id": sa.Integer,
    "deezer_playlist_id": sa.BigInteger,
    "title": sa.Text,
    "creator": sa.Text,
    "description": sa.Text,
    "picture_med": sa.Text,
    "picture_big": sa.Text,
    "nb_tracks": sa.Integer,
    "duration_sec": sa.Integer,
    "synced_at": MOMENT,
    "is_hidden": sa.Boolean,
}
playlist = _table(
    "playlist",
    playlist_id=sa.Integer,
    user_id=sa.Integer,
    **COPIED,
    created_at=MOMENT,
    nb_comparisons=sa.Integer,
    placement_progress=sa.Double,
    nb_rounds=sa.Integer,
    record_progress=sa.Double,
    is_counted=sa.Boolean,
    since_refit=sa.Integer,
    spread=sa.Double,
    period_started_at=MOMENT,
    put_away_up_to=sa.Integer,
)
track = _table(
    "playlist_track",
    playlist_id=sa.Integer,
    track_id=sa.Integer,
    position=sa.Integer,
    elo_rating=sa.Double,
    doubt=sa.Double,
    start_rating=sa.Double,
    start_doubt=sa.Double,
    matches_played=sa.Integer,
    wins=sa.Integer,
    losses=sa.Integer,
    draws=sa.Integer,
    hidden=sa.Text,
)
voice = _table(
    "playlist_voice",
    voice_id=sa.Integer,
    playlist_id=sa.Integer,
    user_id=sa.Integer,
    strong_gap=sa.Double,
    draw_gap=sa.Double,
    repeat=sa.Double,
)
duel = _table(
    "comparison",
    comparison_id=sa.Integer,
    playlist_id=sa.Integer,
    voice_id=sa.Integer,
    user_id=sa.Integer,
    track_a_id=sa.Integer,
    track_b_id=sa.Integer,
    result=sa.Text,
    rating_a_before=sa.Double,
    rating_b_before=sa.Double,
    rating_a_after=sa.Double,
    rating_b_after=sa.Double,
    created_at=MOMENT,
)
member = _table("playlist_member", playlist_id=sa.Integer, user_id=sa.Integer, joined_at=MOMENT)
invite = _table("invite", token=sa.Text, playlist_id=sa.Integer, user_id=sa.Integer, befriends=sa.Boolean)
person = _table("app_user", user_id=sa.Integer, is_guest=sa.Boolean, is_active=sa.Boolean, visibility=sa.Text)
album = _table("album", album_id=sa.Integer, nb_people=sa.Integer)
taste = _table("taste_person", user_id=sa.Integer)


def upgrade() -> None:
    divide(op.get_bind())
    op.drop_index("idx_playlist_member_user_id", table_name="playlist_member")
    op.drop_table("playlist_member")


def downgrade() -> None:
    op.create_table(
        "playlist_member",
        sa.Column("playlist_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("joined_at", sa.DateTime(timezone=True), server_default=sa.func.current_timestamp(), nullable=False),
        sa.ForeignKeyConstraint(
            ["playlist_id"], ["playlist.playlist_id"], name="fk_playlist_member_playlist", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["app_user.user_id"], name="fk_playlist_member_user", ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("playlist_id", "user_id"),
    )
    op.create_index("idx_playlist_member_user_id", "playlist_member", ["user_id"])


def divide(db: sa.Connection) -> None:
    members = defaultdict(list)
    for row in db.execute(sa.select(member).order_by(member.c.joined_at, member.c.user_id)):
        members[row.playlist_id].append(row)
    # Also those that everyone left: the duels of the others are still in them.
    others = db.scalars(
        sa.select(duel.c.playlist_id)
        .join(playlist, playlist.c.playlist_id == duel.c.playlist_id)
        .where(duel.c.user_id.is_distinct_from(playlist.c.user_id))
        .distinct()
    )
    changed = {*members, *others}
    for playlist_id in sorted(changed):
        shared = db.execute(sa.select(playlist).where(playlist.c.playlist_id == playlist_id)).mappings().one()
        changed.update(_give(db, shared, row) for row in members[playlist_id])
        here = duel.c.playlist_id == playlist_id, duel.c.user_id.is_distinct_from(shared["user_id"])
        db.execute(sa.delete(duel).where(*here))
        for table in (voice, invite):
            theirs = table.c.playlist_id == playlist_id, table.c.user_id.is_distinct_from(shared["user_id"])
            db.execute(sa.delete(table).where(*theirs))
    # Once everything is in its place: a ranking may have both given and received.
    for playlist_id in sorted(changed):
        _rate(db, playlist_id)
    counts = sa.select(sa.func.count()).where(playlist.c.album_id == album.c.album_id, playlist.c.is_counted)
    here = sa.select(playlist.c.album_id).where(playlist.c.playlist_id.in_(changed), playlist.c.album_id.is_not(None))
    db.execute(
        sa.update(album).where(album.c.album_id.in_(here)).values(nb_people=counts.correlate(album).scalar_subquery())
    )


def _give(db: sa.Connection, shared: Mapping[str, Any], who: sa.Row) -> int:
    """What a member did in a shared ranking goes to theirs. Gives which one."""
    source = "album_id" if shared["album_id"] is not None else "deezer_playlist_id"
    own = db.execute(
        sa.select(playlist).where(playlist.c.user_id == who.user_id, playlist.c[source] == shared[source])
    ).one_or_none()
    if own:
        own_id = own.playlist_id
    else:
        values = {name: shared[name] for name in COPIED}
        own_id = db.scalar(
            sa.insert(playlist)
            .values(user_id=who.user_id, created_at=who.joined_at, **values)
            .returning(playlist.c.playlist_id)
        )
    theirs = duel.c.playlist_id == shared["playlist_id"], duel.c.user_id == who.user_id
    has_played = db.scalar(sa.select(sa.func.count()).select_from(duel).where(*theirs)) > 0
    _give_tracks(db, shared, own_id, *theirs)
    if has_played:
        mine = voice.c.playlist_id == own_id, voice.c.user_id == who.user_id
        voice_id = db.scalar(sa.select(voice.c.voice_id).where(*mine))
        if voice_id is None:
            new = sa.insert(voice).values(playlist_id=own_id, user_id=who.user_id).returning(voice.c.voice_id)
            voice_id = db.scalar(new)
        db.execute(sa.update(duel).where(*theirs).values(playlist_id=own_id, voice_id=voice_id))
        if shared["is_hidden"] and own and not own.is_hidden:
            # What was played out of sight must not show, nor leave a mark on the map of tastes.
            db.execute(sa.update(playlist).where(playlist.c.playlist_id == own_id).values(is_hidden=True))
            db.execute(sa.delete(taste).where(taste.c.user_id == who.user_id))
    _give_links(db, shared["playlist_id"], own_id, who.user_id)
    return own_id


def _give_tracks(db: sa.Connection, shared: Mapping[str, Any], own_id: int, *theirs: sa.ColumnElement[bool]) -> None:
    """All of them to a ranking without any. Otherwise only those of the duels, out of sight like a track that left the
    playlist: they still say something of the others, and the next update from Deezer shows them if they are there."""
    known = set(db.scalars(sa.select(track.c.track_id).where(track.c.playlist_id == own_id)))
    there = sa.select(track.c.track_id, track.c.position, track.c.hidden).where(
        track.c.playlist_id == shared["playlist_id"]
    )
    rows = [dict(row._mapping, playlist_id=own_id) for row in db.execute(there)]
    if known:
        played = {
            i for pair in db.execute(sa.select(duel.c.track_a_id, duel.c.track_b_id).where(*theirs)) for i in pair
        }
        rows = [{**row, "hidden": "gone"} for row in rows if row["track_id"] in played - known]
    else:
        totals = {"nb_tracks": shared["nb_tracks"], "duration_sec": shared["duration_sec"]}
        db.execute(sa.update(playlist).where(playlist.c.playlist_id == own_id).values(totals))
    if rows:
        db.execute(sa.insert(track), rows)


def _give_links(db: sa.Connection, shared_id: int, own_id: int, user_id: int) -> None:
    """The links they sent now lead to their own ranking. When it had the same one, that one takes the answers."""
    own = {
        row.befriends: row.token
        for row in db.execute(sa.select(invite).where(invite.c.playlist_id == own_id, invite.c.user_id == user_id))
    }
    sent = db.execute(sa.select(invite).where(invite.c.playlist_id == shared_id, invite.c.user_id == user_id)).all()
    for link in sent:
        same = own.get(link.befriends)
        if same is None:
            db.execute(sa.update(invite).where(invite.c.token == link.token).values(playlist_id=own_id))
            continue
        for name in ("invite_answer", "invite_ask"):
            about = _table(name, token=sa.Text, user_id=sa.Integer)
            known = db.scalars(sa.select(about.c.user_id).where(about.c.token == same)).all()
            db.execute(
                sa.update(about).where(about.c.token == link.token, about.c.user_id.not_in(known)).values(token=same)
            )


def _rate(db: sa.Connection, playlist_id: int) -> None:
    """The ratings and the figures of a ranking, as if its duels had been played one after the other, in their order."""
    # Only needed where some people shared a ranking: a new database never comes here.
    from app.services.rating_service import Ranking, Tally, TrackRating, Voice, refit, refit_pair

    row = db.execute(sa.select(playlist).where(playlist.c.playlist_id == playlist_id)).one()
    hidden = dict(
        db.execute(sa.select(track.c.track_id, track.c.hidden).where(track.c.playlist_id == playlist_id)).all()
    )
    duels = db.execute(sa.select(duel).where(duel.c.playlist_id == playlist_id).order_by(duel.c.comparison_id)).all()
    ids = {i for d in duels if d.result != SKIPPED for i in (d.track_a_id, d.track_b_id)}
    ranking = Ranking(tracks={i: TrackRating() for i in hidden if hidden[i] is None or i in ids})
    figures = {i: dict.fromkeys(("matches_played", "wins", "losses", "draws"), 0) for i in hidden}
    tallies, seen, since_refit = [], [], 0
    for d in duels:
        pair = d.track_a_id, d.track_b_id
        before = after = [ranking.tracks[i].rating if i in ranking.tracks else TrackRating().rating for i in pair]
        if d.result != SKIPPED:
            answer = ANSWERS[d.result]
            ranking.voices.setdefault(d.voice_id, Voice())
            tallies.append(Tally(d.voice_id, *pair, answer))
            refit_pair(ranking, pair, answer, [t for t in tallies if {t.first, t.second} & {*pair}])
            after = [ranking.tracks[i].rating for i in pair]
            since_refit += 1
            if 2 * since_refit >= row.nb_tracks:
                refit(ranking, tallies)
                since_refit = 0
            for i, side in zip(pair, (answer, -answer), strict=True):
                figures[i]["matches_played"] += 1
                figures[i]["wins" if side > 0 else "losses" if side < 0 else "draws"] += 1
        seen.append(
            {
                "of": d.comparison_id,
                "rating_a_before": before[0],
                "rating_b_before": before[1],
                "rating_a_after": after[0],
                "rating_b_after": after[1],
            }
        )
    refit(ranking, tallies, sweeps=LAST_SWEEPS)

    if seen:
        columns = [name for name in seen[0] if name != "of"]
        db.execute(
            sa.update(duel)
            .where(duel.c.comparison_id == sa.bindparam("of"))
            .values({name: sa.bindparam(name) for name in columns}),
            seen,
        )
    for i, counts in figures.items():
        now = ranking.tracks.get(i, TrackRating())
        db.execute(
            sa.update(track)
            .where(track.c.playlist_id == playlist_id, track.c.track_id == i)
            .values(elo_rating=now.rating, doubt=now.doubt, start_rating=None, start_doubt=None, **counts)
        )
    for voice_id, habits in ranking.voices.items():
        values = {"strong_gap": habits.strong_gap, "draw_gap": habits.draw_gap, "repeat": habits.repeat}
        db.execute(sa.update(voice).where(voice.c.voice_id == voice_id).values(values))

    played = [figures[i]["matches_played"] for i in hidden if hidden[i] is None]
    progress = sum(min(n, PLACED) for n in played) / (PLACED * len(played)) if played else 0.0
    owner = db.execute(sa.select(person).where(person.c.user_id == row.user_id)).one()
    is_seen = owner.is_active and not owner.is_guest and owner.visibility == "public" and not row.is_hidden
    db.execute(
        sa.update(playlist)
        .where(playlist.c.playlist_id == playlist_id)
        .values(
            nb_comparisons=len(tallies),
            placement_progress=progress,
            nb_rounds=min(played, default=0),
            record_progress=_to_next_record(played),
            is_counted=bool(row.album_id is not None and is_seen and progress >= PODIUM_FROM),
            since_refit=0,
            spread=ranking.spread,
            period_started_at=next((d.created_at for d in duels if d.result != SKIPPED), None),
            put_away_up_to=0,
        )
    )


def _to_next_record(played: list[int]) -> float:
    since = 0
    for until in (GOLD, PLATINUM, DIAMOND):
        if min(played, default=0) < until:
            return sum(min(n, until) - since for n in played) / (len(played) * (until - since)) if played else 0.0
        since = until
    return 1.0
