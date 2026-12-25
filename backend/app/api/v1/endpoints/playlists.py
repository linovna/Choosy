from collections.abc import Sequence

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.schemas.albums import TogetherHistory
from app.schemas.playlists import (
    DeezerLinkPublic,
    DeezerLinkRequest,
    ImportPlaylistRequest,
    ImportPlaylistResponse,
    PlaylistHistory,
    PlaylistPublic,
    PlaylistUpdateRequest,
    Role,
    SongFound,
    SyncPlaylistResponse,
)
from app.schemas.social import AddMemberRequest, PlaylistMemberPublic
from app.schemas.tracks import PlaylistTrackPublic, TrackPublic
from app.services.cover_service import CoverService
from app.services.deezer_service import DeezerService
from app.services.demo_service import DemoDeezer
from app.services.history_service import HistoryService
from app.services.playlist_service import PlaylistService, precision_of
from app.services.sharing_service import PersonalTrack, SharingService
from app.services.skin_service import SkinService
from app.services.together_service import TogetherService

router = APIRouter()

# Deezer limits the whole server: one person must not use it all. Enough for all that one choice can hold
# (`MAX_PICKS` in `deezer-profile.tsx`), with a few retries.
limit_imports = limit_by_user("import", 30)
limit_links = limit_by_user("link", 20)


@router.get("", response_model=list[PlaylistPublic])
def list_playlists(
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[PlaylistPublic]:
    """The playlists the user ranks: their own, and those shared with them."""
    user_id = current_user.user_id
    return [
        _public(p, "owner" if p.user_id == user_id else "member")
        for p in PlaylistService().list_playlists(db, user_id=user_id)
    ]


@router.get("/songs", response_model=list[SongFound])
def search_songs(
    q: str = Query(min_length=1, max_length=100),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[SongFound]:
    """Songs of the user's own music by their title, with the place they gave them."""
    return PlaylistService().search_songs(db, user_id=current_user.user_id, text=q)


def _public(playlist: Playlist, role: Role) -> PlaylistPublic:
    return PlaylistPublic.model_validate(playlist).model_copy(update={"role": role})


@router.get("/{playlist_id}", response_model=PlaylistPublic)
def get_playlist(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    return _public(*PlaylistService().get_visible_playlist(db, user=current_user, playlist_id=playlist_id))


@router.patch("/{playlist_id}", response_model=PlaylistPublic)
def update_playlist(
    payload: PlaylistUpdateRequest,
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    user_id = current_user.user_id
    # First: a title may be refused, and nothing must then have changed.
    playlist = PlaylistService().update_playlist(
        db, user_id=user_id, playlist_id=playlist_id, title=payload.title, is_hidden=payload.is_hidden
    )
    if "cover_url" in payload.model_fields_set:
        CoverService().choose(db, user_id=user_id, playlist_id=playlist_id, url=payload.cover_url)
    if "record_skin" in payload.model_fields_set:
        SkinService().choose_for(db, user=current_user, playlist_id=playlist_id, skin=payload.record_skin)
    return playlist


@router.delete("/{playlist_id}")
def delete_playlist(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> dict:
    PlaylistService().delete_playlist(db, user_id=current_user.user_id, playlist_id=playlist_id)
    return {"ok": True}


@router.post("/link", response_model=DeezerLinkPublic, dependencies=[Depends(limit_links)])
def open_link(payload: DeezerLinkRequest) -> DeezerLinkPublic:
    """What a link of Deezer leads to: an album, a playlist or a profile. Nothing is imported."""
    kind, deezer_id = DeezerService().open_link(payload.link)
    return DeezerLinkPublic(kind=kind, deezer_id=deezer_id)


@router.post("/import", response_model=ImportPlaylistResponse, dependencies=[Depends(limit_imports)])
def import_playlist(
    payload: ImportPlaylistRequest,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> ImportPlaylistResponse:
    result = PlaylistService().import_from_deezer(
        db,
        user_id=current_user.user_id,
        link=payload.link,
        overwrite=payload.overwrite,
        deezer=DeezerService(),
    )
    return ImportPlaylistResponse.model_validate(result, from_attributes=True)


@router.post("/{playlist_id}/sync", response_model=SyncPlaylistResponse, dependencies=[Depends(limit_imports)])
def sync_playlist(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> SyncPlaylistResponse:
    """Takes the latest tracks from Deezer and keeps the ranking."""
    result = PlaylistService().sync_from_deezer(
        db, user_id=current_user.user_id, playlist_id=playlist_id, deezer=DeezerService()
    )
    return SyncPlaylistResponse.model_validate(result, from_attributes=True)


@router.delete("/{playlist_id}/tracks/{track_id}", response_model=PlaylistPublic)
def remove_playlist_track(
    playlist_id: int = Path(..., gt=0),
    track_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    """Takes the track out of the ranking. Its duels are kept, and an update from Deezer can bring it back."""
    return PlaylistService().remove_track(db, user_id=current_user.user_id, playlist_id=playlist_id, track_id=track_id)


@router.get("/{playlist_id}/tracks", response_model=list[PlaylistTrackPublic])
def list_playlist_tracks(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[PlaylistTrackPublic]:
    return ranked_public(
        PlaylistService().list_ranked_tracks(db, user=current_user, playlist_id=playlist_id, deezer=DemoDeezer())
    )


def ranked_public(rows: Sequence[PlaylistTrack | PersonalTrack]) -> list[PlaylistTrackPublic]:
    ties, one_in = precision_of(rows)
    return [
        PlaylistTrackPublic(
            track=TrackPublic.model_validate(pt.track),
            position=pt.position,
            elo_rating=pt.elo_rating,
            doubt=pt.doubt,
            tie_group=tie,
            one_in=one_in if place == 0 else None,
            matches_played=pt.matches_played,
            wins=pt.wins,
            losses=pt.losses,
            draws=pt.draws,
        )
        for place, (pt, tie) in enumerate(zip(rows, ties, strict=True))
    ]


@router.get("/{playlist_id}/history", response_model=PlaylistHistory)
def get_history(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    """The ratings along the duels. The titles are those of the list of tracks."""
    return HistoryService().get_history(db, user_id=current_user.user_id, playlist_id=playlist_id)


@router.get("/{playlist_id}/history/mine", response_model=TogetherHistory)
def get_my_history(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    """In a playlist ranked together, from the duels of the current user only."""
    return TogetherService().history_of_mine(db, viewer=current_user, playlist_id=playlist_id)


@router.get("/{playlist_id}/members", response_model=list[PlaylistMemberPublic])
def list_members(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[PlaylistMemberPublic]:
    return SharingService().list_members(db, user_id=current_user.user_id, playlist_id=playlist_id)


@router.get("/{playlist_id}/members/{member_id}/tracks", response_model=list[PlaylistTrackPublic])
def list_member_tracks(
    playlist_id: int = Path(..., gt=0),
    member_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[PlaylistTrackPublic]:
    """The ranking from the duels of one of the people who rank it, for those who rank it too."""
    return ranked_public(
        SharingService().ranking_of(db, user_id=current_user.user_id, playlist_id=playlist_id, member_id=member_id)
    )


@router.post("/{playlist_id}/members", response_model=list[PlaylistMemberPublic])
def add_member(
    payload: AddMemberRequest,
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> list[PlaylistMemberPublic]:
    """Shares the playlist with a friend: their duels then move the same ratings."""
    user_id = current_user.user_id
    SharingService().add_member(db, user_id=user_id, playlist_id=playlist_id, member_id=payload.user_id)
    return SharingService().list_members(db, user_id=user_id, playlist_id=playlist_id)


@router.delete("/{playlist_id}/members/{member_id}")
def remove_member(
    playlist_id: int = Path(..., gt=0),
    member_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
) -> dict:
    """The owner takes someone out, or a member leaves with their own id. Their duels stay."""
    SharingService().remove_member(db, user_id=current_user.user_id, playlist_id=playlist_id, member_id=member_id)
    return {"ok": True}
