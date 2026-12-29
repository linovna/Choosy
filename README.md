# Choosy

Rank the songs of an album or a playlist by answering one question over and over: *which of these two tracks
do you prefer?* Each answer updates the ratings, and the list sorts itself from favourite to
least favourite.

**New here?** [The guide](docs/guide.md) explains in ten minutes, without code, how it all works.

- **Rank** by clicking, swiping or with the arrow keys, with a 30-second preview of each song.
- **Import** any album or public playlist from Deezer, or pick among those of your own Deezer profile. Tracks that cannot be imported are listed with the reason.
- **Albums first**: everyone ranks the same ones, so friends can compare. Playlists work the same way.
- **Update** a playlist when it changes on Deezer, without losing its ranking.
- **Friends**: when friends rank the same album or playlist as you, a common ranking made from all your duels appears by itself. Each keeps their own.
- **Play the final**: the songs that stand out most in all your rankings meet, and your five favourites go on your profile.
- **Share** a ranking by link: your friend ranks the same music at once, without an account, then you see how compatible you are.
- **Compare**: profiles show the albums and playlists people rank, and how compatible you are with them.
- **Taste map**: everyone as a dot, close to those who love the same things, to see whether your taste is niche or mainstream.
- **Search** an album to see how everyone ranks its tracks.
- **Try it without an account**: a guest gets well-known albums to rank, deleted after 24 hours (a month if a friend sent them a link) unless they
  create an account, which keeps their ranking.

## How the ranking works

The ratings are those that best explain all the answers at once, "much better" counting for more than "better", and each
comes with its margin of error. In the ranking of several friends, each person has one voice, however much they play. The next
pair is chosen to teach as much as possible. The rules are in
[`docs/ranking-rules.md`](docs/ranking-rules.md).

## Stack

| Part | Technologies |
|---|---|
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic, NumPy, Rust for the slowest calculations, PostgreSQL with pgvector |
| Frontend | TypeScript, React, Vite, Tailwind CSS, Base UI, TanStack Query, Motion |
| Mobile app | TypeScript, React Native, Expo, Skia, Reanimated, TanStack Query |
| Data | public Deezer API: albums, playlists, covers, previews |
| Delivery | Vercel, Neon, Docker Compose, GitHub Actions |

## Run it

```bash
cp .env.example .env
docker compose up -d
```

The app is on <http://localhost:5173>. The database is migrated when the backend starts.

The mobile app opens on an iPhone with [Expo Go](https://expo.dev/go), on the same Wi-Fi as the computer, while the backend runs:

```bash
npm ci && npm start --workspace mobile    # then scan the code with the camera of the phone
```

The phone only talks to this program, which passes the requests to the backend: `API_PROXY_TARGET` is its address, <http://127.0.0.1:8000> without one.

The public site is on Vercel, with its database on Neon. Each push to `main` builds a new version, which goes public once
both jobs of the CI pass. Its migrations run before that, during the build. A version sent with `vercel deploy --prod`
waits for the same jobs, so its commit must be on GitHub; otherwise, promote it by hand in Vercel.

A second site, <https://choosy-git-dev-lean-8040.vercel.app>, shows `dev`, to try
it before everyone, though its address is open to all. It has its own database on Neon, with made-up people, and the test mode
(`APP_ENV=development`, `TEST_MODE=true`), which opens test accounts without a password. A push does not update it, to spare the deployments that Vercel allows each week. When wanted, this puts the latest
commit of `dev` on GitHub there, with its migrations:

```bash
echo '{"name":"choosy","project":"choosy","gitSource":{"type":"github","repoId":1184788017,"ref":"dev"}}' |
  vercel api /v13/deployments --scope lean-8040 --input -
```

The [admin pages](docs/pages.md#admin) open to the accounts whose addresses are in `ADMIN_EMAILS`, on each site apart, and to every account in the test mode. That setting and those of
the visits are described in [`.env.example`](.env.example); on Vercel, they are environment variables of the project.

On a server of your own instead, one container serves the app and the API on
port 8080 of the host, for an HTTPS proxy to expose:

```bash
export POSTGRES_PASSWORD=… JWT_SECRET_KEY=$(openssl rand -base64 32)   # keep both
docker compose -f docker-compose.prod.yml up -d --build
```

## Checks

Once, to install them:

```bash
python3.12 -m venv backend/.venv && (cd backend && .venv/bin/pip install -r requirements-dev.txt ./native)
npm ci
```

Then, from the root:

```bash
npm run check             # what changed since dev: linters, types, and only the tests that it concerns
npm run check -- --all    # everything, before a release. The CI does it too
```

A test runs again when a function or a file that it used has changed. What passed is remembered for a week, by all the worktrees of the
computer: the first time, everything runs. `--help` says how to give another Python, or another branch than `dev`. How a test is
chosen, and what would escape: [`scripts/check.mjs`](scripts/check.mjs) and
[`backend/tests/only_changed.py`](backend/tests/only_changed.py).

`./native` needs [Rust](https://rustup.rs); without it, [take the module from Docker](backend/native/README.md#install-it).

The [CI](.github/workflows/ci.yml) runs them on every pull request, and the migrations on PostgreSQL.

## Repository layout

| Path | Content |
|---|---|
| `backend/` | FastAPI app: `api/` (routes), `services/` (ratings, matchmaking, Deezer), `models/`, `schemas/`, and the migrations |
| `frontend/` | React app: `pages/`, `components/`, `lib/` (audio player, drawings, what only a browser has) |
| `mobile/` | iPhone app, in progress ([plan](docs/mobile-plan.md)): `app/` (routes), `pages/`, `design/` (pieces of the screens), `device/` (what only a phone has), `records/` |
| `shared/` | logic without a browser, for the site and the mobile app: API client, queries, duels, rules, drawings of the records |
| `docs/` | specification: product, ranking and social rules, pages, design system, decision records, and [the database](docs/database.html), to open in a browser |
| `CLAUDE.md` | rules for the AI coding agents, and where each piece of information lives |

## How it was built

I defined the product and the ranking rules in the specification under `docs/`. The code was
written by AI coding agents working from that specification, under the rules in
[`CLAUDE.md`](CLAUDE.md); the prompts given to them for
version 1.0 are in [the history](https://github.com/linovna/Choosy/blob/741ef7f4eeecfdfcfa9e2c05c0bf243ebe7a417a/docs/agent-prompts.md).

Version 1.1 (December 2026) is a redesign and a hardening pass, also written by an AI agent, Claude Code,
on my direction: new interface in TypeScript, tests, CI, demo. The component foundations follow shadcn and
[`@etic-insa/ui`](https://github.com/ETIC-INSA-Technologies/etic-packages) (both MIT).

Version 2.0 (December 2026) adds albums, friends, shared rankings, profiles and playlist updates, written by
Claude Code too, on my direction.

Version 2.1 (December 2026) adds the name Choosy, a new landing page, a demo made of albums, undoing duels, custom
covers and pixel art avatars, password changes and hosting on Vercel, written by Claude Code too, on my direction.

The ranking method (December 2026) was studied on simulated listeners, then written, by Claude Code, on my direction:
I chose between its proposals. The study is in [`docs/ranking/`](docs/ranking/README.md).

The final (December 2026), proposed by Claude Code and reshaped by me, so that it gathers the songs that stand out most rather
than the first of each list, was designed and written by Claude Code, formula included.

The common ranking of an album (December 2026) was redesigned by Claude Code, formula and study included, after I asked for a score
with solid mathematical grounds.

The mix (December 2026) is my idea, and so are its kinds and its recap; Claude Code designed how it chooses the rankings and wrote it.

The share link and the names on other networks (December 2026) are my ideas; Claude Code proposed how they work in detail and
wrote them.

The page that explains the calculations to the users, and its parts with the formulas (December 2026), are my idea, written and drawn by Claude Code.

The vectors of tastes and the map of everyone (December 2026) are my idea, as a way to learn how such systems scale; so is
sending the map in parts, as the maps of the world do. Claude Code
chose the method, measured it on simulated people and wrote it. The study is in [`docs/ranking/vectors.md`](docs/ranking/vectors.md).
Rewriting the slowest part of it in Rust, to learn that language, is my wish; Claude Code wrote it. The calculation of the ratings followed, then, when I asked where else Rust would help, those that compare many people: Claude Code measured what was worth moving, and wrote it too.

The mobile app (December 2026, in progress) is my idea. Claude Code proposed the technologies and drew the screens, which I had reworked until they suited me, and writes the code.

The admin pages (December 2026) are my idea; Claude Code proposed the figures they show, except the countries and the devices, which I asked for, and wrote them.

The name Choosy, its mascot, the two eyes of the logo, and the description of the mascot's character (December 2026)
come from proposals drawn and written by Claude Code, among which I chose. The app was called Music Rankings
before.

Ideas for later are in [`docs/todo.md`](docs/todo.md) (in French).

Not affiliated with Deezer. Covers and previews belong to their owners.
