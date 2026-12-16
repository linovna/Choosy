# Working on Choosy

Rules for the AI agents working on this repository. What the app is, how to run it and how the folders are
laid out: [`README.md`](README.md).

## Working with Lino

- Lino owns the product and decides what it does. Answer in French; code, documents and commits are in English.
- The repository is public. Pushing, merging into `main`, deploying or publishing needs Lino's explicit agreement, each
  time. Local commits are free. The squash merge into the local `dev` is described in "Branches".
- Never commit `.env`, and never send personal data to an outside service.
- The README says what was done by AI and what was done by Lino: keep that statement exact.

## Branches

`dev` gathers all finished work, so that Lino has one branch to look at. Nobody works on it directly.

- Start each task on its own branch, from `dev`. If the session opened on another base, run `git merge dev` first.
  Never start from, or merge, the unfinished branch of another session: it would enter `dev` twice.
- When the task is finished and its checks pass, squash merge it into `dev`. Whether it is finished is yours to judge: it
  may be obvious, or there may be more to do.
- `dev` may be open in another folder, so do not check it out. From your branch, with everything committed:

  ```bash
  git merge dev    # solve the conflicts here, and run the checks again if it brought anything
  git push --receive-pack='git -c receive.denyCurrentBranch=updateInstead receive-pack' . \
    "$(git commit-tree 'HEAD^{tree}' -p dev -m 'What changed and why')":refs/heads/dev
  ```

  This only writes to the local repository. If it is refused, another session was faster (start again from `git merge dev`)
  or the folder where `dev` is open has uncommitted changes (tell Lino, never force).
- Once it is in `dev`, always delete the branch, here and on GitHub if it was pushed there: a branch that exists is work
  that is not finished. Lino's agreement to delete is given by this rule, only for a branch whose work is all in `dev`.

  ```bash
  git diff --quiet dev && git switch --detach dev && git branch -D <branch>    # refuses if something is missing in dev
  ```

  To go on, create a new branch from `dev`.
- A worktree goes the same way: once its work is in `dev` and nothing waits for Lino's answer, it is deleted. The folder of
  your own session goes when the session is archived or deleted; remove with `git worktree remove`, never `--force`,
  any other that you created or that no session uses.
- Before stopping, commit everything, even unfinished work. End a finished task by telling Lino, in one sentence, whether
  it is in `dev` and whether the session can be deleted; if not, what is left.

## Going to production

Only when Lino asks, and always from `dev` to `main` in one merge: never a commit pushed to `main` directly. `main` then
shows one merge for each release, and the CI passes before the database of production is migrated.

```bash
git push origin dev
gh pr create --base main --head dev --title 'What the release brings' --body '…'
gh pr checks --watch
gh pr merge --merge --match-head-commit "$(git rev-parse origin/dev)"    # what was checked, and nothing that came since
```

The whole of `dev` goes: if Lino asked for a part of it only, say what else would leave with it, and ask. `dev` stays.
Afterwards, look at the public site.

## Reporting to Lino

Lino follows several tasks at once: a report must be understood in under a minute.

- Start with the outcome in one or two sentences. Then only what changes something for Lino: a visible behaviour,
  a choice made on Lino's behalf, a risk, a decision to take. A small task needs nothing after the outcome.
- Success is the default, so do not report it: checks that pass, steps followed, files touched, nothing pushed. Report
  what failed, what could not be checked, and what differs from the request.
- Say each thing once, and do not bring back what an earlier message already said.
- Other branches and sessions are background. Mention them only when they block or change what Lino has to do, in
  one sentence.
- Prefer a few plain sentences to sections and lists. Details come when Lino asks.

## One source per fact

Every fact is written in one place. Read the source for your task, not all of them.

| You need | Source |
|---|---|
| What the product is for, and where it is going | [`docs/product-vision.md`](docs/product-vision.md) |
| Ratings, placement, choice of the duels | [`docs/ranking-rules.md`](docs/ranking-rules.md) |
| Better ways to rank: what was tried, measured, retained | [`docs/ranking/`](docs/ranking/README.md) |
| Friends, sharing, profiles: who may do or see what | [`docs/social-rules.md`](docs/social-rules.md) |
| What each page shows and does | [`docs/pages.md`](docs/pages.md) |
| How to use colours, type, states | [`docs/design-system.md`](docs/design-system.md); values in `frontend/src/index.css` |
| Tables and columns | `backend/app/models/`; overview in [`backend/README.md`](backend/README.md) |
| Routes, requests, responses | `backend/app/api/v1/endpoints/`, `backend/app/schemas/`; conventions in [`backend/README.md`](backend/README.md) |
| Libraries and versions | `backend/requirements.txt`, `frontend/package.json` |
| Commands to run and check the app | [`README.md`](README.md) |
| What is planned | [`docs/todo.md`](docs/todo.md) |
| What was done | `git log` |
| Why a past choice was made, before questioning it | [`docs/adr/`](docs/adr), not needed otherwise |

The documents say what is wanted; the code says what is. When they disagree, find out which one is wrong and
fix it in the same change. If that is a product choice, ask.

## Writing documentation

- Before writing a fact, look for its source: update it there, and link to it from anywhere else.
- Do not describe what the code already shows (columns, routes, file lists, versions). A detail the code
  cannot show goes in a comment or a docstring next to it.
- A change of behaviour updates its document in the same commit.
- No activity log: the commit message says what changed and why.
- An ADR keeps one thing: the reason for a choice that is costly to reverse (schema, infrastructure, a major
  library), and what was rejected. Most changes need none. Twenty lines at most, from
  [`000-template.md`](docs/adr/000-template.md); the rules that result go in the documents above, the details in
  the code. Check the numbers already taken on the other branches.

## Code

- Routes stay thin: the logic is in `services/`.
- Elo, matchmaking and agreement are pure functions, without database access.
- Deezer is only called from `services/deezer_service.py`, which protects a quota shared by all visitors.
  Tests fake it; never trigger the quota on purpose.
- Access to a playlist goes through `accessible_to`, `visible_to`, `open_to`, `get_owned_playlist`, or
  `counted_for_everyone` for common rankings, in `services/playlist_service.py`. Do not write another access rule elsewhere.
- The schema changes only through an Alembic migration.
- The frontend calls the API only from `frontend/src/lib/api.ts`, whose types mirror the schemas: change both.
- Prefer the simple, usual solution. Not wanted: microservices, GraphQL, server-side rendering, a global state
  library, Kubernetes. Docker Compose runs the app in development, Vercel and Neon host it (`vercel.json`).
- No server draws a page when it is visited. A page that is the same for everyone may be drawn once, during the build, as the
  landing page is (`frontend/prerender.ts`): it must then render without a browser (`window`, `localStorage`).

## Before you finish

Run the checks of the README for the sides you changed, and look at the changed screens in a browser. If a change to
the API does not show: `docker compose restart backend`.
