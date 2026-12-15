# Database schema — Music Rankings

## Purpose

This document defines the **database schema used by the application**.

It is the **source of truth for AI agents implementing or interacting with the database**.
The schema supports:

* multiple users
* albums and playlists from Deezer
* Elo-based ranking within playlists
* reconstruction of rating evolution through stored comparison history

Tracks and albums are **global entities**, while ranking data is **scoped to playlists owned by users**. An owner can
share a playlist with friends, who rank it with them.

# Diagram

What everyone shares is on one side (`album`, `track`), what belongs to people on the other. `playlist` is someone's
ranking, of an album or of a Deezer playlist.

```mermaid
erDiagram
    app_user ||--o{ playlist : owns
    app_user ||--o{ playlist_member : "joins as"
    app_user |o--o{ comparison : plays
    app_user ||--o{ friendship : "is in"
    album |o--o{ playlist : "is ranked in"
    album |o--o{ track : contains
    playlist ||--o{ playlist_member : "is shared with"
    playlist ||--o{ playlist_track : rates
    playlist ||--o{ comparison : "is ranked by"
    track ||--o{ playlist_track : "is rated in"
    track ||--o{ comparison : "meets another in"

    app_user {
        int user_id PK
        text username UK
        text email UK
        text password_hash
        text avatar_url
        bool is_active
        bool is_guest
        bool is_suggested
        text visibility "private, friends, public"
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }
    friendship {
        int user_low_id PK, FK
        int user_high_id PK, FK
        int requested_by_id FK
        timestamptz created_at
        timestamptz accepted_at "null: still a request"
    }
    album {
        bigint album_id PK "Deezer id"
        text title
        text artist
        date release_date
        text cover_med
        text cover_big
        timestamptz synced_at
    }
    track {
        bigint track_id PK "Deezer id"
        text title
        text artist
        text album
        bigint album_id FK "when its album is ranked"
        int album_position
        int duration_sec
        text preview_url
        text cover_url
    }
    playlist {
        int playlist_id PK
        int user_id FK
        bigint album_id FK "either this one"
        bigint deezer_playlist_id "or that one"
        text title "null for an album"
        text creator "on Deezer"
        text description
        text picture_med
        text picture_big
        int nb_tracks
        int duration_sec
        bool is_hidden "left out of the profile"
        timestamptz created_at
        timestamptz updated_at
        timestamptz synced_at
    }
    playlist_member {
        int playlist_id PK, FK
        int user_id PK, FK
        timestamptz joined_at
    }
    playlist_track {
        int playlist_id PK, FK
        bigint track_id PK, FK
        int position "place on Deezer"
        float elo_rating "800 at first"
        int matches_played
        int wins
        int losses
        int draws
        text hidden "gone or removed"
    }
    comparison {
        int comparison_id PK
        int playlist_id FK
        int user_id FK "null: deleted account"
        bigint track_a_id FK
        bigint track_b_id FK
        text result "A, B or D"
        float rating_a_before
        float rating_b_before
        float rating_a_after
        float rating_b_after
        timestamptz created_at
    }
```

# Entity Overview

Core tables:

* `App_User`
* `Album`
* `Playlist`
* `Track`
* `Playlist_Track`
* `Comparison`
* `Playlist_Member`
* `Friendship`

Relationships:

```
App_User 1 ────< Playlist
Album 1 ────< Playlist   (a ranking of that album)
Album 1 ────< Track
Playlist >──< Track      (via Playlist_Track)
Playlist 1 ────< Comparison
Playlist >──< App_User   (via Playlist_Member, the owner excluded)
App_User >──< App_User   (via Friendship)
App_User 1 ────< Comparison
```

Design principles:

* **Tracks and albums are global**
* **Rankings are playlist-scoped**
* **Playlists are user-owned**, and can have members
* **Comparison history enables Elo evolution reconstruction**

# Table Summary

## App_User

Stores application users.
Supports authentication, acivity tracking, and profile display.

### Columns

| column        | type        | notes                    |
| ------------- | ----------- | ------------------------ |
| user_id       | PK          | internal user identifier |
| username      | TEXT        | unique username          |
| email         | TEXT        | unique email             |
| password_hash | TEXT        | hashed password          |
| avatar_url    | TEXT        | optional profile image   |
| last_login_at | TIMESTAMPTZ | last successful login    |
| is_active     | BOOLEAN     | account enabled state    |
| is_guest      | BOOLEAN     | demo account, deleted after 24 hours unless converted (migration 0004) |
| is_suggested  | BOOLEAN     | shown to friends of friends (migration 0007) |
| visibility    | TEXT        | who sees the profile: `private`, `friends` or `public`, see ADR-007 (migration 0010) |
| created_at    | TIMESTAMPTZ | account creation time    |
| updated_at    | TIMESTAMPTZ | last change of the account; signing in does not count |

### Constraints

```
PRIMARY KEY (user_id)
UNIQUE (username)
UNIQUE (email)
```

## Album

An album of Deezer, **shared by everyone** who ranks it (ADR-008). Nobody owns it, and it holds no rating.

### Columns

| column       | type        | notes                                             |
| ------------ | ----------- | ------------------------------------------------- |
| album_id     | PK          | Deezer album id                                   |
| title        | TEXT        | album title                                       |
| artist       | TEXT        | main artist                                       |
| release_date | DATE        | empty when Deezer does not know                   |
| cover_med    | TEXT        | cover image                                       |
| cover_big    | TEXT        | cover image                                       |
| synced_at    | TIMESTAMPTZ | last time the album and its tracks were taken from Deezer |

Its tracks are those whose `album_id` is this one, in the order of `album_position`.

## Playlist

Someone's ranking, either of an album (`album_id`) or of a Deezer playlist (`deezer_playlist_id`). Both work the same
way (ADR-008).

A playlist is **owned by exactly one user**. Without `Playlist_Member` rows, it is personal.

Multiple users may import the same Deezer playlist.
The Deezer identifier is therefore stored separately (`deezer_playlist_id`)
while `playlist_id` remains the internal primary key.

### Columns

| column             | type              | notes                               |
| ------------------ | ----------------- | ----------------------------------- |
| playlist_id        | PK                | internal playlist identifier        |
| user_id            | FK → User.user_id | owner of the playlist               |
| album_id           | FK → Album.album_id | the album it ranks, or null (migration 0008) |
| deezer_playlist_id | BIGINT            | original Deezer playlist id, null for an album |
| title              | TEXT              | playlist title; null for an album, which has its own |
| creator            | TEXT              | who made the playlist on Deezer; null for an album, and for a playlist imported before migration 0012 until its next update |
| description        | TEXT              | playlist description                |
| nb_tracks          | INTEGER           | number of tracks in the ranking     |
| duration_sec       | INTEGER           | total duration in seconds           |
| picture_med        | TEXT              | playlist image; null for an album   |
| picture_big        | TEXT              | playlist image; null for an album   |
| created_at         | TIMESTAMPTZ       | record creation                     |
| updated_at         | TIMESTAMPTZ       | last change of this row; duels do not count |
| is_hidden          | BOOLEAN           | left out of the profile, only open to those who rank it, see ADR-007 (migration 0010) |
| synced_at          | TIMESTAMPTZ       | last time the tracks were taken from Deezer (migration 0005) |

### Constraints

```
PRIMARY KEY (playlist_id)

FOREIGN KEY (user_id)
    REFERENCES User(user_id)

UNIQUE (user_id, deezer_playlist_id)
UNIQUE (user_id, album_id)

FOREIGN KEY (album_id)
    REFERENCES Album(album_id)

CHECK ((album_id IS NULL) = (deezer_playlist_id IS NOT NULL))
CHECK ((album_id IS NULL) = (title IS NOT NULL))
```

This prevents a user from importing the same playlist or album twice while still allowing multiple users to import it.

## Track

Stores track metadata.

Tracks are **global entities** shared by all users.

The primary key is the **Deezer track identifier**.

### Columns

| column       | type    | notes               |
| ------------ | ------- | ------------------- |
| track_id     | PK      | Deezer track id     |
| title        | TEXT    | track title         |
| artist       | TEXT    | main artist         |
| album        | TEXT    | album name, known even when nobody ranks the album |
| album_id     | FK → Album.album_id | filled once someone ranks the album (migration 0008) |
| album_position | INTEGER | place on the album  |
| duration_sec | INTEGER | duration in seconds |
| preview_url  | TEXT    | preview audio url   |
| cover_url    | TEXT    | album cover url (nullable, added in migration 0002) |

### Constraints

```
PRIMARY KEY (track_id)

FOREIGN KEY (album_id)
    REFERENCES Album(album_id)
    ON DELETE SET NULL
```

## Playlist_Track

Association table linking tracks to playlists.

This table also stores **ranking data specific to a playlist**.

A track may appear in many playlists, but **only once per playlist**.

### Columns

| column         | type                      | notes                 |
| -------------- | ------------------------- | --------------------- |
| playlist_id    | FK → Playlist.playlist_id | playlist              |
| track_id       | FK → Track.track_id       | track                 |
| position       | INTEGER                   | place on Deezer, from 1: orders the tracks whose ratings are equal. Null for a playlist imported before migration 0011, until its next update |
| elo_rating     | DOUBLE PRECISION          | current Elo rating    |
| matches_played | INTEGER                   | number of comparisons |
| wins           | INTEGER                   | wins                  |
| losses         | INTEGER                   | losses                |
| draws          | INTEGER                   | draws                 |
| hidden         | TEXT                      | null when ranked; `gone` (left the Deezer playlist) or `removed` (by the user), see ADR-005. Added in migration 0003 |

### Constraints

```
PRIMARY KEY (playlist_id, track_id)

FOREIGN KEY (playlist_id)
    REFERENCES Playlist(playlist_id)

FOREIGN KEY (track_id)
    REFERENCES Track(track_id)
```

Ranking is always **scoped to a playlist**.

## Comparison

Stores the **history of comparisons between tracks**.

This table stores the history of track comparisons and enables reconstruction of Elo rating evolution.

Each record contains the ratings of both tracks before and after the match.

### Columns

| column          | type                      | notes                              |
| --------------- | ------------------------- | ---------------------------------- |
| comparison_id   | PK                        | comparison identifier              |
| playlist_id     | FK → Playlist.playlist_id | playlist where comparison occurred |
| user_id         | FK → App_User.user_id     | who played it; null once the account is deleted. Added in migration 0006 |
| track_a_id      | FK → Track.track_id       | first track                        |
| track_b_id      | FK → Track.track_id       | second track                       |
| result          | TEXT                      | `A`, `B`, or `D` (draw)            |
| rating_a_before | DOUBLE PRECISION          | rating before match                |
| rating_b_before | DOUBLE PRECISION          | rating before match                |
| rating_a_after  | DOUBLE PRECISION          | rating after match                 |
| rating_b_after  | DOUBLE PRECISION          | rating after match                 |
| created_at      | TIMESTAMPTZ               | match timestamp                    |

### Constraints

```
PRIMARY KEY (comparison_id)

FOREIGN KEY (playlist_id)
    REFERENCES Playlist(playlist_id)

FOREIGN KEY (track_a_id)
    REFERENCES Track(track_id)

FOREIGN KEY (track_b_id)
    REFERENCES Track(track_id)
```

`result` values:

```
A → track_a wins
B → track_b wins
D → draw
```

The winning track can be inferred from `result`.

## Playlist_Member

People who rank a playlist along with its owner. The owner has no row here. Added in migration 0006, see ADR-006.

| column      | type                      | notes                 |
| ----------- | ------------------------- | --------------------- |
| playlist_id | FK → Playlist.playlist_id | shared playlist       |
| user_id     | FK → App_User.user_id     | member, not the owner |
| joined_at   | TIMESTAMPTZ               | when they were added  |

`PRIMARY KEY (playlist_id, user_id)`

## Friendship

One row per pair of people, the lower user id first, so that a pair cannot exist twice. Added in migration 0006.

| column          | type                  | notes                              |
| --------------- | --------------------- | ---------------------------------- |
| user_low_id     | FK → App_User.user_id | the lower id of the two            |
| user_high_id    | FK → App_User.user_id | the higher id of the two           |
| requested_by_id | FK → App_User.user_id | which of the two asked             |
| created_at      | TIMESTAMPTZ           | when they asked                    |
| accepted_at     | TIMESTAMPTZ           | null while the request is pending  |

`PRIMARY KEY (user_low_id, user_high_id)`

# Ranking Scope

Elo ratings are **not global**. They are stored in `Playlist_Track` and scoped to:

```
playlist_id + track_id
```

The same track appearing in multiple playlists maintains **independent ratings**.

# Data Ownership Rule

A user reaches a playlist when they own it or are a member of it:

```
Playlist.user_id = current_user
OR EXISTS (Playlist_Member of this playlist with user_id = current_user)
```

Ranking, comparisons, and track associations must always be executed within such a playlist. Editing, deleting and
sharing it are reserved for its owner. The table of rights is in ADR-006.

# SQL DDL (PostgreSQL)

The following DDL is the **authoritative schema definition**.

```sql
CREATE TABLE app_user (
    user_id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    avatar_url TEXT,
    last_login_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_guest BOOLEAN NOT NULL DEFAULT FALSE,
    is_suggested BOOLEAN NOT NULL DEFAULT TRUE,
    visibility TEXT NOT NULL DEFAULT 'public',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_user_visibility
        CHECK (visibility IN ('private', 'friends', 'public'))
);

CREATE TABLE album (
    album_id BIGINT PRIMARY KEY,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    release_date DATE,
    cover_med TEXT,
    cover_big TEXT,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE playlist (
    playlist_id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    album_id BIGINT,
    deezer_playlist_id BIGINT,
    title TEXT,
    creator TEXT,
    description TEXT,
    nb_tracks INTEGER NOT NULL,
    duration_sec INTEGER NOT NULL,
    picture_med TEXT,
    picture_big TEXT,
    is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_playlist_user
        FOREIGN KEY (user_id)
        REFERENCES app_user(user_id)
        ON DELETE CASCADE,

    CONSTRAINT uq_playlist_user_deezer
        UNIQUE (user_id, deezer_playlist_id),

    CONSTRAINT uq_playlist_user_album
        UNIQUE (user_id, album_id),

    CONSTRAINT fk_playlist_album
        FOREIGN KEY (album_id)
        REFERENCES album(album_id),

    CONSTRAINT chk_playlist_source
        CHECK ((album_id IS NULL) = (deezer_playlist_id IS NOT NULL)),

    CONSTRAINT chk_playlist_title
        CHECK ((album_id IS NULL) = (title IS NOT NULL))
);

CREATE TABLE track (
    track_id BIGINT PRIMARY KEY,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    album TEXT NOT NULL,
    album_id BIGINT,
    album_position INTEGER,
    duration_sec INTEGER NOT NULL,
    preview_url TEXT,
    cover_url TEXT,

    CONSTRAINT fk_track_album
        FOREIGN KEY (album_id)
        REFERENCES album(album_id)
        ON DELETE SET NULL
);

CREATE TABLE playlist_track (
    playlist_id INTEGER NOT NULL,
    track_id BIGINT NOT NULL,
    position INTEGER,
    elo_rating DOUBLE PRECISION NOT NULL DEFAULT 800,
    matches_played INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    draws INTEGER NOT NULL DEFAULT 0,
    hidden TEXT,

    PRIMARY KEY (playlist_id, track_id),

    CONSTRAINT fk_playlist_track_playlist
        FOREIGN KEY (playlist_id)
        REFERENCES playlist(playlist_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_playlist_track_track
        FOREIGN KEY (track_id)
        REFERENCES track(track_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_playlist_track_elo_nonnegative
        CHECK (elo_rating >= 0),

    CONSTRAINT chk_playlist_track_match_counts
        CHECK (wins + losses + draws = matches_played),

    CONSTRAINT chk_playlist_track_hidden
        CHECK (hidden IN ('gone', 'removed'))
);

CREATE TABLE comparison (
    comparison_id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    playlist_id INTEGER NOT NULL,
    user_id INTEGER,
    track_a_id BIGINT NOT NULL,
    track_b_id BIGINT NOT NULL,
    result TEXT NOT NULL,
    rating_a_before DOUBLE PRECISION NOT NULL,
    rating_b_before DOUBLE PRECISION NOT NULL,
    rating_a_after DOUBLE PRECISION NOT NULL,
    rating_b_after DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_comparison_playlist
        FOREIGN KEY (playlist_id)
        REFERENCES playlist(playlist_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_comparison_user
        FOREIGN KEY (user_id)
        REFERENCES app_user(user_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_comparison_track_a
        FOREIGN KEY (track_a_id)
        REFERENCES track(track_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_comparison_track_b
        FOREIGN KEY (track_b_id)
        REFERENCES track(track_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_comparison_result
        CHECK (result IN ('A', 'B', 'D')),

    CONSTRAINT chk_comparison_distinct_tracks
        CHECK (track_a_id <> track_b_id),

    CONSTRAINT chk_comparison_rating_before_nonnegative
        CHECK (rating_a_before >= 0 AND rating_b_before >= 0),

    CONSTRAINT chk_comparison_rating_after_nonnegative
        CHECK (rating_a_after >= 0 AND rating_b_after >= 0)
);

CREATE TABLE playlist_member (
    playlist_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (playlist_id, user_id),

    CONSTRAINT fk_playlist_member_playlist
        FOREIGN KEY (playlist_id)
        REFERENCES playlist(playlist_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_playlist_member_user
        FOREIGN KEY (user_id)
        REFERENCES app_user(user_id)
        ON DELETE CASCADE
);

CREATE TABLE friendship (
    user_low_id INTEGER NOT NULL,
    user_high_id INTEGER NOT NULL,
    requested_by_id INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    accepted_at TIMESTAMPTZ,

    PRIMARY KEY (user_low_id, user_high_id),

    CONSTRAINT fk_friendship_user_low
        FOREIGN KEY (user_low_id)
        REFERENCES app_user(user_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_friendship_user_high
        FOREIGN KEY (user_high_id)
        REFERENCES app_user(user_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_friendship_requested_by
        FOREIGN KEY (requested_by_id)
        REFERENCES app_user(user_id)
        ON DELETE CASCADE,

    CONSTRAINT chk_friendship_order
        CHECK (user_low_id < user_high_id),

    CONSTRAINT chk_friendship_requester
        CHECK (requested_by_id IN (user_low_id, user_high_id))
);

CREATE INDEX idx_track_album_id
    ON track(album_id);

CREATE INDEX idx_playlist_album_id
    ON playlist(album_id);

CREATE INDEX idx_playlist_member_user_id
    ON playlist_member(user_id);

CREATE INDEX idx_friendship_user_high_id
    ON friendship(user_high_id);

CREATE INDEX idx_comparison_user_id
    ON comparison(user_id);

CREATE INDEX idx_playlist_track_track_id
    ON playlist_track(track_id);

CREATE INDEX idx_playlist_track_playlist_elo
    ON playlist_track(playlist_id, elo_rating DESC);

CREATE INDEX idx_comparison_playlist_created_at
    ON comparison(playlist_id, created_at DESC);
```

# Index Strategy

Indexes prioritize the most frequent operations:

* loading playlists for a user
* retrieving ranked tracks within a playlist
* accessing comparison history

Key index patterns:

```
Playlist(user_id, deezer_playlist_id)   unique constraint
Playlist(user_id, album_id)             unique constraint
Playlist(album_id)
Track(album_id)
Playlist_Track(playlist_id, track_id)   primary key
Playlist_Track(playlist_id, elo_rating)
Playlist_Track(track_id)
Comparison(playlist_id, created_at)
```

These support ranking queries, matchmaking logic, and historical analysis without excessive indexing.
An index also serves queries on its first column alone: no separate index on `user_id` or `playlist_id`.

# Implementation Notes

* `Track.track_id` corresponds directly to the **Deezer track id**.
* `Playlist.playlist_id` is an **internal identifier**, distinct from `deezer_playlist_id`.
* Elo ratings default to **800**.
* Comparison records store ratings **before and after updates** to enable historical reconstruction.

The schema intentionally remains **minimal and implementation-focused** to avoid unnecessary database complexity while supporting the ranking system and multi-user architecture.
