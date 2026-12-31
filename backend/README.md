# Backend

FastAPI app. Commands to run and check it: [`../README.md`](../README.md). Tests use an in-memory SQLite database and a
fake Deezer; the CI also runs the migrations on PostgreSQL. With `TEST_DATABASE_URL`, the address of an empty PostgreSQL
database whose tables get deleted, they run there instead, along with those on simultaneous requests.

## Data model

The models in `app/models` are the schema; the CI checks that the migrations match them. A change to a column updates
this diagram in the same commit, then `python -m scripts.draw_database` redraws [`docs/database.html`](../docs/database.html), the same thing
to explore in a browser: by theme, table by table, with a search.

```mermaid
erDiagram
    app_user ||--o{ playlist : owns
    app_user ||--o{ friendship : "is in"
    app_user ||--o{ block : "blocks, is blocked"
    app_user ||--o{ report : "sends, receives"
    app_user ||--o{ put_away : "no longer wants"
    app_user |o--o{ feedback : writes
    app_user ||--o{ device : "is told on"
    app_user ||--o{ apple_account : "opens with"
    app_user ||--o{ told_notice : "was told"
    app_user ||--o{ invite : sends
    album |o--o{ playlist : "is ranked in"
    album |o--o{ track : contains
    album ||--o| album_ranking : "is ranked by all"
    deezer_playlist |o--o{ playlist : "is ranked in"
    playlist ||--o| playlist_cover : "may have"
    playlist ||--o{ invite : "is sent with"
    invite ||--o{ invite_answer : "is answered by"
    app_user ||--o{ invite_answer : answers
    invite ||--o{ invite_ask : "is sent in the app by"
    app_user ||--o{ invite_ask : "is asked"
    app_user ||--o{ user_skin : earned
    app_user ||--o{ activity : "came on"
    playlist ||--o{ playlist_track : rates
    playlist ||--o{ comparison : "is ranked by"
    app_user ||--o{ final_comparison : "plays in their final"
    track ||--o{ playlist_track : "is rated in"
    playlist_track ||--o{ comparison : "meets another in"
    track ||--o{ final_comparison : "meets another in"
    taste_space ||--o{ taste_person : places
    taste_space ||--o{ taste_track : places
    app_user ||--o| taste_person : "may be"
    track ||--o| taste_track : "may be"
    people_group ||--o{ people_group_member : has
    app_user ||--o{ people_group_member : "is in"
    people_group ||--o{ people_group_music : "is to rank"
    app_user |o--o{ people_group_music : proposes
    people_group ||--o{ people_group_invite : "is joined by"
    app_user ||--o{ people_group_invite : "receives, sends"
    app_user ||--o| home_day : "has on Home"
    app_user ||--o{ played_day : "plays on"

    app_user {
        int user_id PK
        text code UK "ends the address of the profile"
        text username
        text email UK
        text password_hash
        text avatar_design "nullable"
        text instagram "nullable"
        text tiktok "nullable"
        text snapchat "nullable"
        text record_skin "nullable"
        text eyes_skin "nullable"
        timestamptz last_login_at "nullable"
        boolean is_active
        boolean is_suggested
        text visibility "private, friends or public"
        timestamptz open_until "nullable"
        boolean is_guest
        date joined_on "null for a guest"
        boolean was_guest "before the account"
        bigint deezer_profile_id "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    user_skin {
        int user_id PK, FK
        text skin PK
        boolean is_seen
        timestamptz earned_at
    }
    activity {
        int user_id PK, FK
        date day PK
        int nb_duels
        boolean has_come "counted in origin"
    }
    past_day {
        date day PK
        int guests
        int guests_playing
        int guests_joining
        int accounts
        int active
        int duels
        int links_opened
        int links_answered
    }
    origin {
        date day PK
        text kind PK "country, app or site"
        text name PK
        int people
    }
    deezer_opening {
        date day PK
        text kind PK "album, playlist or track"
        int times
    }
    friendship {
        int user_low_id PK, FK
        int user_high_id PK, FK
        int requested_by_id FK
        timestamptz created_at
        timestamptz accepted_at "null while it is a request"
        timestamptz put_away_at "nullable, declined"
        timestamptz taken_back_at "nullable"
    }
    block {
        int user_id PK, FK
        int blocked_id PK, FK
        timestamptz created_at
    }
    report {
        int reporter_id PK, FK
        int reported_id PK, FK
        text reason
        text details "nullable"
        timestamptz created_at
    }
    put_away {
        int user_id PK, FK
        text kind PK "album, playlist or person"
        bigint target_id PK "number on Deezer, or of the person"
        int friend_id PK "0, or who it is not to be asked of"
        timestamptz created_at
    }
    feedback {
        int feedback_id PK
        int user_id FK "null once the guest is gone"
        text kind "idea or problem"
        text words
        text app "nullable"
        timestamptz created_at
    }
    device {
        text token PK
        int user_id FK
        boolean is_test
        smallint utc_offset "null for an app that does not say it"
        text language "null for English"
        timestamptz created_at
    }
    apple_account {
        text sub PK
        int user_id FK
        text refresh_token "nullable"
        timestamptz created_at
    }
    told_notice {
        int user_id PK, FK
        text key PK "the news"
        text thread "the notice that shows it"
        timestamptz told_at
    }
    featured {
        text kind PK "album of the week, song of the day"
        date day PK
        bigint deezer_id "maybe not in album nor track"
        text title
        text artist
        bigint album_id
        text album
        text cover_url "nullable"
        boolean is_planned "by an administrator"
    }
    played_day {
        int user_id PK, FK
        date day PK "on the clock of the person"
        int nb_duels "for the goal of the day"
    }
    home_day {
        int user_id PK, FK
        date day
        jsonb duel "nullable"
        jsonb song "nullable"
    }
    album_ranking {
        bigint album_id PK, FK
        timestamptz computed_at
        jsonb tracks
    }
    album {
        bigint album_id PK "Deezer id"
        text title
        text artist
        text plain_title "for the search"
        text plain_artist "for the search"
        date release_date "nullable"
        text cover_med "nullable"
        text cover_big "nullable"
        timestamptz synced_at
        int nb_people "whose ranking is counted"
        float lot "0 to 1, by chance, to draw some"
    }
    deezer_playlist {
        bigint deezer_playlist_id PK "Deezer id"
        int nb_people "whose ranking is counted"
    }
    track {
        bigint track_id PK "Deezer id"
        text title
        text artist
        text album "its name"
        bigint album_id FK "nullable"
        int album_position "nullable"
        date release_date "nullable, asked once someone listens"
        text isrc "of the recording, whatever its number; nullable"
        int duration_sec
        text preview_url "nullable"
        text cover_url "nullable"
    }
    playlist {
        int playlist_id PK
        int user_id FK "unique with each source"
        bigint album_id FK "null for a playlist"
        bigint deezer_playlist_id "null for an album"
        text title "null for an album"
        text creator "nullable"
        text description "nullable"
        int nb_tracks
        int duration_sec
        text picture_med "nullable"
        text picture_big "nullable"
        text cover_url "chosen by the owner, nullable"
        boolean is_hidden
        boolean is_archived
        text record_skin "nullable"
        text mixed_skin "of One of each, nullable"
        timestamptz created_at
        timestamptz synced_at
        int nb_comparisons
        float placement_progress
        int nb_rounds
        float record_progress
        boolean is_counted "by the common ranking"
        int since_refit "duels since"
        float spread "of the ratings, in points"
        float strong_gap "what much better means for its owner"
        float draw_gap "what equal means for its owner"
        float repeat "0 to 1, how much the same answer counts again"
        timestamptz period_started_at "nullable"
        int put_away_up_to "last duel before the period"
    }
    playlist_cover {
        int playlist_id PK, FK
        text token UK
        bytea content
    }
    taste_space {
        int space_id PK
        timestamptz learned_at
        int nb_people
        bytea overlap
        bytea shape
        float close_from
        jsonb company
        jsonb landmarks
    }
    taste_person {
        int user_id PK, FK
        int space_id FK
        vector taste "32 numbers, HNSW index"
        float x
        float y
        int number "order drawn by lot"
    }
    taste_track {
        bigint track_id PK, FK
        int space_id FK
        vector taste "32 numbers"
    }
    rate_limit {
        text key PK
        timestamptz started_at
        int hits
    }
    invite {
        text token PK
        int playlist_id FK "unique with user_id and befriends"
        int user_id FK "the sender"
        boolean befriends
        timestamptz created_at
    }
    invite_answer {
        text token PK, FK
        int user_id PK, FK
        text name "of a guest, nullable"
        timestamptz started_at
        timestamptz answered_at "null until they see the result"
        timestamptz seen_at "by the sender, nullable"
    }
    invite_ask {
        text token PK, FK
        int user_id PK, FK "the friend"
        timestamptz asked_at
        timestamptz taken_back_at "by the sender, nullable"
        timestamptz put_away_at "by the friend, nullable"
    }
    people_group {
        int group_id PK
        text code UK "ends its address"
        text name
        text plain_name "for the search"
        boolean is_open "anyone finds it"
        timestamptz created_at
    }
    people_group_member {
        int group_id PK, FK
        int user_id PK, FK
        timestamptz joined_at
        boolean is_manager
        timestamptz removed_at "by a manager, nullable"
    }
    people_group_music {
        int group_id PK, FK
        text kind PK "album or playlist"
        bigint deezer_id PK "maybe not in album"
        text title
        text artist "nullable"
        text picture_med "nullable"
        text picture_big "nullable"
        int proposed_by_id FK "nullable"
        timestamptz proposed_at
    }
    people_group_invite {
        int group_id PK, FK
        int user_id PK, FK "the friend"
        int invited_by_id PK, FK "the sender"
        timestamptz invited_at
        timestamptz taken_back_at "nullable"
        timestamptz put_away_at "by the friend, nullable"
    }
    playlist_track {
        int playlist_id PK, FK
        bigint track_id PK, FK
        int position
        float elo_rating
        float doubt "of the rating, in points"
        float start_rating "of the period, nullable"
        float start_doubt "of the period, nullable"
        int matches_played
        int wins
        int losses
        int draws
        text hidden "null, gone or removed"
        bigint former_track_id "its number before Deezer replaced it, nullable"
    }
    comparison {
        int comparison_id PK
        int playlist_id FK
        bigint track_a_id FK "of this playlist"
        bigint track_b_id FK "of this playlist"
        text result "A+, A, D, B, B+, or S for skipped"
        text first_heard "A or B, nullable"
        text key "unique in the playlist: sent twice, it counts once, nullable"
        float rating_a_before
        float rating_b_before
        float rating_a_after
        float rating_b_after
        timestamptz created_at
    }
    final_comparison {
        int comparison_id PK
        int user_id FK
        bigint track_a_id FK
        bigint track_b_id FK
        text result "as in comparison"
        text key "unique for the person, nullable"
        boolean is_last "ended the final"
        timestamptz created_at
    }
```

- `album` and `track` are shared by everyone, under their Deezer id. They hold no rating.
- `playlist` is someone's ranking, of an album or of a Deezer playlist. `creator` is who made the playlist on
  Deezer, not its owner here. `deezer_playlist` only says how many people rank the same one.
- `playlist_track` holds the rating: the same song has independent ratings in two playlists. A track out of the ranking
  is hidden, not deleted: every query on a ranking must leave hidden tracks out. `position` is the place on Deezer, which
  orders the tracks whose ratings are equal.
- The figures of a `playlist`, of an `album` and of a `deezer_playlist` (duels played, progress, people who count) are stored, in the same transaction as what changes them:
  whatever changes a ranking calls `figures_service.py` ([ADR-016](../docs/adr/016-stored-figures.md)). No page counts them again, nor goes through
  the rankings of everyone.
- `activity` has one row for each person and each day they came, with their duels: the admin pages count these instead of the duels. Whatever
  adds or takes back a duel calls `activity_service.py`. `past_day` keeps the totals of the people deleted since, added by
  `user_service.delete_users`: delete accounts through it only ([ADR-017](../docs/adr/017-activity-by-day.md)). `origin` has the countries and the
  devices of a day, as totals from the start, and `deezer_opening` how many times Deezer was opened from here.
- `played_day` has the duels of a person by their own days, for their goal: `daily_service.py`, called wherever `activity_service.py` counts an answer.
- A guest's `playlist` is created without its `playlist_track` rows, so that the demo opens quickly. They come the first
  time someone opens it or plays a duel: `nb_tracks` above zero without any row means "not loaded yet".
- A track or an album that no playlist uses any more is deleted, like the guests of the day before (a month for those who answered a link): a few at a time, when a
  new guest arrives (`cleanup_service.py`). Without the demo, nothing is cleaned.
- `comparison` is one duel, with both ratings before and after: the ratings can be rebuilt from the history.
- `people_group` and `people_group_member` hold only who is in what: the rankings of a group are computed from those of its members, and nothing of them is stored. `people_group_music` is what is proposed to it, `people_group_invite` the friends invited inside the app.
- `final_comparison` is one duel of the [final](../docs/ranking-rules.md#the-final). Neither its ratings nor its finalists are saved.

## API conventions

With the development stack running, all routes are on <http://localhost:8000/docs>. What that page does not say:

- An error is `{"detail": "..."}`, a message the interface can show. A `422` also has an `errors` list.
- It comes, like the rest of what the server writes, in the language of `Accept-Language`, French or English. The code has the English sentence, as `Said` when there are values
  in it, and `app/core/french.py` its French one ([how to write it](../docs/french.md)). A notice is written for each phone, in `device.language`.
- A playlist the user does not rank answers `404`, as if it did not exist, except to look at one its owner shows them.
  What only its owner may do answers `404` to anyone else, a visitor included ([social rules](../docs/social-rules.md)).
- The `/playlists` and `/matchups` routes also serve albums. A `deezer_id` means nothing without its `kind`: an album and
  a playlist can have the same number.
- `/i/{token}` and `/g/{code}` are outside `/api`: they are the pages that messaging apps read to draw a link ([ADR-011](../docs/adr/011-link-previews.md)).
- The mobile app says the model of the phone in `X-Device-Model`. The country comes from a header that Vercel writes: unknown in development.
- `426`: the mobile app, which says its version in `X-App-Version`, is older than `OLDEST_APP`.
- The versions of the app already installed keep calling these routes: a route only grows. `tests/test_app_contract.py` compares them with those of the
  last version published, kept in `app_contract.json` by `python -m app.core.app_contract` the day it is sent.
- `429`: too many times the same thing in a minute, an hour or a day. The limits are in `app/core/limits.py`, counted in `rate_limit` by account
  or by hashed address, and the answer says when to try again.
- `/admin` answers `404` to anyone but the [administrators](../docs/social-rules.md#administrators).
- `502`: Deezer, or Vercel for the visits, does not answer. `503`: the Deezer quota is used up, try again after `Retry-After`.

## A crowd to develop with

The map of tastes needs 200 people, and the [admin pages](../docs/pages.md#admin) a past. In test mode, this
adds made-up people, who came over four months and rank well-known albums, then `--remove` takes them away:

```bash
docker compose exec backend python -m scripts.populate --people 1500
```

## Ranking simulation

```bash
python -m simulations.convergence --sizes 50 --spreads narrow
```

Compares the matchmaking with other strategies on simulated playlists; `simulations.application` measures the real
services, as the app plays them, and `simulations.ahead` with duels chosen before the last answers; `simulations.early` compares whole
algorithms on the first duels, and `simulations.strong` for duels with strong choices. `simulations.regimes` adds
the distance to the hidden ratings and the long run; `simulations.compatibility` compares two people; `simulations.product` plays tastes that move, several people on
one playlist, a track far ahead, albums linked by a few duels and the cost of the calculation. `--help` lists the
options. The results are in [`docs/ranking/`](../docs/ranking/README.md).

Their slow tests are left out of `pytest`. The CI runs them; after a change to the ranking, the matchmaking or
`simulations/`, run them too, with `pytest -m ""`.

## Migrations

Pending migrations run each time the container starts. To create one after changing a model, with the development
stack running:

```bash
docker compose exec backend python -m alembic revision --autogenerate -m "describe change"
```

Read the generated file before committing it.

## The part in Rust

[`native/`](native/README.md) holds the slowest calculations: the ratings, the common ranking of an album, the vectors, the neighbours and the steps of the map of tastes,
how alike many people are, the duel that divides them, the search of names.
Python keeps the settings, the rules and the database around them. Docker compiles it with the image and Vercel during the build.
The app does not start without it.
