# API usage for frontend development

This document summarizes the backend endpoints required by the frontend UI flows.

Base path: `/api/v1`

## Authentication

- `POST /auth/register`
  - Request:
    - `username` (string, required)
    - `email` (email, required)
    - `password` (string, min 8, required)
  - Response `201`: user object (`user_id`, `username`, `email`, `avatar_url`, `is_guest`)
- `POST /auth/login`
  - Request: `email`, `password`
  - Response `200`: `{ "access_token": "...", "token_type": "bearer" }`
- `GET /auth/demo`
  - Response `200`: `{ "enabled": true }` when the demo is available
- `GET /auth/demo/sample`
  - Response `200`: `title` and up to 5 `tracks` (`title`, `artist`, `cover_url`) for the landing page; `404` when the demo is disabled
- `POST /auth/demo`
  - Creates a guest account with an album and a playlist to rank. Response `201`: same as login; `404` when disabled
- `POST /auth/convert` (protected, guests only)
  - Turns the guest into a real account, which keeps its playlists and rankings. Request: same as register
  - Response `200`: same as login, with a new token; `403` for a real account, `409` when the username or email is taken
- `POST /auth/logout`
  - Response `200`: `{ "ok": true }`
- `GET /auth/me`
  - Protected, returns current user payload

### Auth header for protected routes

`Authorization: Bearer <access_token>`

## Users / settings

- `GET /users/me` (protected)
- `PATCH /users/me` (protected)
  - Request (partial): `username`, `email`, `is_suggested` (be suggested to the friends of one's friends), `visibility` (who sees the profile: `private`, `friends` or `public`)
  - Response: updated user object

## Playlists

- `GET /playlists` (protected)
- `GET /playlists/{playlist_id}` (protected)
- `PATCH /playlists/{playlist_id}` (protected)
  - Request (partial): `title`, `picture_med`, `picture_big`, `is_hidden` (left out of the profile)
- `DELETE /playlists/{playlist_id}` (protected)
  - Response `200`: `{ "ok": true }`
- `POST /playlists/import` (protected)
  - Request:
    - `playlist_url_or_id` (Deezer URL of a playlist or an album, or Deezer playlist id)
    - `overwrite` (boolean, default false)
  - Response:
    - `status = "imported"` for new/overwritten import
    - `status = "exists"` if playlist already exists and `overwrite=false`
    - includes playlist metadata in both cases
    - `skipped`: tracks left out, `without_preview`: tracks imported without sound (`title`, `artist`, `reason`)
- `GET /playlists/{playlist_id}/tracks` (protected)
  - Returns playlist tracks ordered by Elo descending
- `DELETE /playlists/{playlist_id}/tracks/{track_id}` (protected)
  - Takes the track out of the ranking, returns the updated playlist. Its comparisons are kept, and an update brings it back if it is still in the Deezer playlist
- `POST /playlists/{playlist_id}/sync` (protected)
  - Takes the latest tracks from Deezer and keeps the ranking. Title and cover do not change
  - Response: `playlist`, and the tracks `added`, `returned` (with their former rating) and `gone` (`track_id`, `title`, `artist`, `cover_url`)

A playlist here is someone's ranking of a Deezer playlist or of an album: `kind` is `playlist` or `album`, and every
`/playlists` and `/matchups` route works on both. `deezer_id` means nothing without the kind. An album also has an
`artist` and a `release_date`, a playlist a `creator` (on Deezer); changing the title or the cover of an
album answers `400`, since they are the same for everyone.

A playlist carries `owner` (`user_id`, `username`, `avatar_url`), `nb_members` (people who rank it with the owner, 0
for a personal one), `synced_at` (last time its tracks were taken from Deezer), `nb_comparisons` and `placement_progress` (share of the placement matches played, 0 to 1).

`GET /playlists` lists the user's own playlists and those shared with them. A member can read a shared
playlist and play its duels; changing it (`PATCH`, `DELETE`, sync, removing a track) is for its owner: `403`.

`GET /playlists/{playlist_id}` and its tracks also answer to people the owner shows the playlist to, with `role = "viewer"`
(otherwise `owner` or `member`). Everything else answers `404` to them.
Who that is depends on the `visibility` of the owner's account, and never includes a hidden playlist.

### Sharing

- `GET /playlists/{playlist_id}/members` (protected)
  - The owner first, then the members: `user_id`, `username`, `avatar_url`, `is_owner`, `nb_comparisons` (duels played)
- `POST /playlists/{playlist_id}/members` (protected, owner)
  - Request: `user_id` of a friend. Response: the new list. `403` if they are not a friend, `409` if already in
- `DELETE /playlists/{playlist_id}/members/{user_id}` (protected)
  - The owner takes someone out, or a member leaves with their own id. Their duels stay

## Friends

Every call answers with `friends`, `received` and `sent`, lists of `user_id`, `username`, `avatar_url`. Guests get `403`.

- `GET /friends` (protected)
- `POST /friends` (protected)
  - Request: `username`, exact. Sends a request, or accepts the one this person already sent. `404` unknown, `409` already asked or friends
- `POST /friends/{user_id}/accept` (protected)
- `DELETE /friends/{user_id}` (protected)
  - Ends a friendship, declines a request or takes one back
- `GET /friends/suggestions` (protected)
  - Up to 10 friends of friends, with `nb_mutual_friends`, most in common first

## Profiles

- `GET /profiles?username=` (protected, guests get `403`)
  - A profile closed to the caller is only `hidden = true`, `user` and `relation`; otherwise `hidden = false`
  - `404` for an unknown person or a guest. The name is a query parameter because it can hold any character
  - Response: `user`, `relation` (`self`, `friends`, `received`, `sent`, `none`), `member_since`, `nb_friends`, `nb_comparisons`, `nb_albums`,
    `nb_playlists`, `mutual_friends`, `albums` and `playlists` (the five most ranked of each), `favourites`, `agreement`
  - `agreement`, or null without five comparable tracks: `share` (0 to 1), `nb_tracks`, `both_love`, `disagreements` (`track`, `my_rank`, `their_rank`)
- `GET /profiles/playlists?username=&kind=` (protected, guests get `403`)
  - All the albums (`kind=album`) or playlists (`kind=playlist`) of a profile, most ranked first; `403` if it is closed to the caller
  - A playlist has its `podium` (first three tracks) once it is reliable

## Tracks

- `GET /tracks/{track_id}/preview` (protected)
  - Response `200`: `{ "preview_url": "..." }`, a URL that plays now, for a track of a playlist the user ranks; `404` when there is none

## Matchups / ranking loop

- `GET /matchups/next?playlist_id={id}` (protected)
  - Returns 2 candidate tracks for versus view:
    - `track_a`, `track_b`
    - each contains `track` metadata + `elo_rating` + `matches_played` + `cover_image_url`
- `POST /matchups/result` (protected)
  - Request:
    - `playlist_id`
    - `track_a_id`
    - `track_b_id`
    - `result`: `"A"` (A wins), `"B"` (B wins), or `"D"` (draw)
  - Response:
    - persisted comparison payload with ratings before/after

## Example flow (frontend)

1. `POST /auth/register` (first time only)
2. `POST /auth/login`
3. Store `access_token`
4. `GET /playlists`
5. `GET /playlists/{playlist_id}/tracks` (playlist page)
6. `GET /matchups/next?playlist_id={playlist_id}`
7. `POST /matchups/result`
8. Repeat steps 6-7

## Notes for frontend integration

- Protected endpoints require `Authorization: Bearer <access_token>`.
- `GET /matchups/next` expects `playlist_id` as a query parameter (not path parameter).
- `POST /matchups/result` supports only `"A"`, `"B"`, `"D"` for `result`.
- `POST /playlists/import` can return `status: "exists"` when `overwrite=false`; frontend should prompt user to confirm overwrite.
- `POST /auth/logout` is stateless; frontend should clear stored token.

## Common errors

- `400` bad request:
  - invalid Deezer link or id
  - not enough tracks to rank
  - invalid matchup result or same track sent twice
- `401` unauthorized:
  - missing/invalid/expired token
  - invalid login credentials
  - payload often includes: `{ "detail": "Could not validate credentials" }` or `{ "detail": "Invalid credentials" }`
- `403` forbidden:
  - inactive user
  - guest account trying to change its profile or to have friends
  - member of a shared playlist trying something reserved for its owner
- `404` not found:
  - playlist neither owned by nor shared with the authenticated user, or unknown id
  - Deezer playlist or album that is private or does not exist
  - track not found in selected playlist
- `409` conflict:
  - register/update uses existing username/email
- `422` validation (FastAPI/Pydantic request validation):
  - payload shape: `{ "detail": "Validation error", "errors": [ ... ] }`
- `429` too many sign-in, sign-up or demo requests (production, from nginx)
- `502` Deezer does not answer
- `503` too many requests sent to Deezer: none is sent until the delay in `Retry-After`

## Minimal request examples

### Register

```json
{
  "username": "alice",
  "email": "alice@example.com",
  "password": "password123"
}
```

### Login

```json
{
  "email": "alice@example.com",
  "password": "password123"
}
```

### Submit matchup result

```json
{
  "playlist_id": 1,
  "track_a_id": 123,
  "track_b_id": 456,
  "result": "A"
}
```

