# Working on Choosy

Rules for the AI agents working on this repository. What the app is, how to run it and how the folders are
laid out: [`README.md`](README.md).

## Working with Lino

- Lino owns the product and decides what it does. Answer in French; code, documents and commits are in English.
- The repository is public. Merging into `main`, deploying or publishing needs Lino's explicit agreement, each time. Your branch is
  pushed to GitHub as you work, and a finished feature goes to `dev`, here and on GitHub, without asking: see "Branches".
- Never commit `.env`, and never send personal data to an outside service.
- The README says what was done by AI and what was done by Lino: keep that statement exact.

## Branches

The closer to production, the rarer the commits:

| Branch | What a commit is | When | Where |
|---|---|---|---|
| yours | a small step | as often as useful | here, and on GitHub several times along the way |
| `dev` | one finished feature | when it is finished and checked | here and on GitHub |
| `main`, the public site | one merge of what `dev` has gathered | now and then, when Lino agrees | here and on GitHub |

### Your branch

- Start each task on its own branch, from `dev`. If the session opened on another base, run `git merge dev` first.
  Never start from, or merge, the unfinished branch of another session: it would enter `dev` twice.
- Nobody works on `dev` or `main` directly.
- Push it to GitHub from the first commit that holds together, then after each step, without waiting for the feature to be finished:
  `git push -u origin HEAD`. The work is then safe, and can be followed from anywhere. Never force a push.
- Everyone can read it there, unfinished or not: look at what you commit as if it were already in `dev`.
- A pushed branch is neither tested by GitHub nor put online by Vercel, whose previews would apply its migrations to the database of `dev`.
  To try one on a real phone, with Lino's agreement, name it `preview/…`.
- Before stopping, commit and push everything, even unfinished work.

### A finished feature goes to `dev`

Whether it is finished is yours to judge: it may be obvious, or there may be more to do. With its checks passed and
everything committed, squash merge it. `dev` is open in the main folder, which <http://localhost:5173> shows to Lino: do not
check it out, the first push below updates that folder.

```bash
git merge dev    # solve the conflicts here, and run the checks again if it brought anything
git push --receive-pack='git -c receive.denyCurrentBranch=updateInstead receive-pack' . \
  "$(git commit-tree 'HEAD^{tree}' -p "$(git merge-base HEAD dev)" -m 'What changed and why')":refs/heads/dev
git push origin dev
```

- The parent is the `dev` that you merged and checked, never `-p dev`: with it, what another session pushed in the meantime, or what
  an unfinished merge left out, would be erased without a word.
- The first push only writes to the local repository. If it is refused, another session was faster (start again from
  `git merge dev`) or the main folder has uncommitted changes (tell Lino). Never force either push.
- GitHub does not test `dev`, by choice, to spare its Actions: the checks you run here are the only ones before a release.
- If the feature brings a migration: `docker compose restart backend` in the main folder, which applies it.
- The message is what the history of `dev` keeps of the feature, in public: write it for someone who was not there.

### Then clean up

- Always delete the branch once it is in `dev`, here and on GitHub: a branch that exists is work that
  is not finished. Lino's agreement to delete is given by this rule, only for a branch whose work is all in `dev`.

  ```bash
  git diff --quiet dev && git switch --detach dev && git branch -D <branch>    # refuses if something is missing in dev
  git push origin --delete <branch>    # only once the line above has passed
  ```

  To go on, create a new branch from `dev`.
- Stop the servers and containers that you started.
- A worktree goes once its work is in `dev` and nothing waits for Lino's answer. The folder of your own session goes
  when Lino deletes the session: never archive one, Lino would lose sight of it. Remove with `git worktree remove`, never
  `--force`, any other that you created or that no session uses.
- End by telling Lino, in one sentence, whether the work is in `dev` and whether the session can be deleted; if not, what is
  left.

### Now and then, `main` catches up with `dev`

Once a feature is in `dev`, look at how late `main` is: `git log --oneline origin/main..dev`. When several features wait there,
or one that visitors would miss, propose the release to Lino and say what it would bring. Otherwise, say nothing of it.

With Lino's agreement, the whole of `dev` goes in one merge, through a pull request: the CI then passes before the database
of production is migrated. Never push a commit to `main` directly.

```bash
gh pr create --base main --head dev --title 'What the release brings' --body '…'
gh pr checks --watch
gh pr merge --merge --match-head-commit "$(git rev-parse origin/dev)"    # what was checked, and nothing that came since
git fetch origin
git push --receive-pack='git -c receive.denyCurrentBranch=updateInstead receive-pack' . origin/main:refs/heads/main
```

If Lino asked for a part of `dev` only, say what else would leave with it, and ask. `dev` is never deleted. Afterwards, look at
the public site.

## Reporting to Lino

Lino follows several tasks at once: a report must be understood in under a minute.

- Open with one line that recalls what Lino asked and where to look at it (page, address): Lino comes back from another
  task. Then the outcome in one or two sentences. Then only what changes something for Lino: a visible behaviour,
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
| Libraries and versions | `backend/requirements.txt`, `frontend/package.json`, `mobile/package.json`, `shared/package.json` |
| Commands to run and check the app | [`README.md`](README.md) |
| What is planned | [`docs/todo.md`](docs/todo.md) |
| The mobile app: its steps, and the rules it follows | [`docs/mobile-plan.md`](docs/mobile-plan.md) |
| How a screen of the mobile app is thought, and how fast it must be | [`docs/mobile-design.md`](docs/mobile-design.md) |
| What was done | `git log` |
| Why a past choice was made, before questioning it | [`docs/adr/`](docs/adr), not needed otherwise |

The documents say what is wanted; the code says what is. When they disagree, find out which one is wrong and
fix it in the same change. If that is a product choice, ask.

## Writing documentation

- Before writing a fact, look for its source: update it there, and link to it from anywhere else.
- Do not describe what the code already shows (columns, routes, file lists, versions). A detail the code
  cannot show goes in a comment or a docstring next to it.
- A change of behaviour updates its document in the same commit.
- A change of the ranking or social rules also updates the page that tells them to the users, `frontend/src/pages/how-it-works.tsx`,
  those with the formulas, `how-it-works-maths.tsx` and `how-it-works-tastes.tsx`, and the short version of the app, `mobile/src/app/how-it-works.tsx`.
- No activity log: the commit message says what changed and why.
- An ADR keeps one thing: the reason for a choice that is costly to reverse (schema, infrastructure, a major
  library), and what was rejected. Most changes need none. Twenty lines at most, from
  [`000-template.md`](docs/adr/000-template.md); the rules that result go in the documents above, the details in
  the code. Check the numbers already taken on the other branches.

## Code

- Routes stay thin: the logic is in `services/`.
- Ratings, matchmaking and compatibility are pure functions, without database access.
- Deezer is only called from `services/deezer_service.py`, which protects a quota shared by all visitors.
  Tests fake it; never trigger the quota on purpose. One exception: the browser asks for a preview that the server does not
  have, from `frontend/src/lib/deezer-preview.ts`, and so does the phone, from `mobile/src/device/deezer-preview.ts` ([ADR-003](docs/adr/003-matchmaking-and-previews.md)).
- Access to a playlist goes through `accessible_to`, `visible_to`, `open_to`, `get_owned_playlist` (in `services/playlist_service.py`), or
  `opened_by_link` for an invitation, `compared_by_link` for those who answered it, `shown_to_everyone` for what is used without a name, `drawn_without_a_name` for the map of tastes, `counted_for_everyone` for common rankings and `ranked_by_friends` for those of friends, in
  `services/access.py`. Do not write another access rule elsewhere.
- No page goes through the rankings of everyone while someone waits: what is counted is stored, by `services/figures_service.py`, with what changes it
  ([ADR-016](docs/adr/016-stored-figures.md)).
- Rust is for a calculation that grows with the number of people or duels, once measured as slow; not for what waits for the database
  ([ADR-013](docs/adr/013-rust-module.md)).
- The schema changes only through an Alembic migration.
- The site and the mobile app call the API only from `shared/src/api.ts`, whose types mirror the schemas: change both.
- `shared/` holds the logic that every app needs, and runs without a browser: its types and its linter refuse the rest. What depends on
  the device is given to it by each app: `connect` in `shared/src/device.ts`, `DuelTools` in `shared/src/use-duel.ts`. A file goes there when the
  [mobile app](docs/mobile-plan.md) needs it, not before.
- The mobile app only takes the versions of the native libraries that Expo Go has: add one with `npx expo install`, from `mobile/`. A new piece of
  its screens goes in `mobile/src/design/`, and is shown in `mobile/src/app/workshop/pieces.tsx`. React has the same version in the site and in the app.
- Prefer the simple, usual solution. Not wanted: microservices, GraphQL, server-side rendering, a global state
  library, Kubernetes. Docker Compose runs the app in development, Vercel and Neon host it (`vercel.json`).
- No server draws a page when it is visited. A page that is the same for everyone may be drawn once, during the build, as the
  landing page is (`frontend/prerender.ts`): it must then render without a browser (`window`, `localStorage`).
  One exception: the preview of a share link, for messaging apps only ([ADR-011](docs/adr/011-link-previews.md)).

## Before you finish

Checks are what takes the most time in a session:

- While you work, run only the tests of what you change: `pytest tests/test_x.py`, `npx vitest run src/x.test.tsx`
  from `frontend/` or `shared/`, `npx jest src/x` from `mobile/`.
- Once the work is finished, `npm run check` from the root: it only runs what your branch changed and what never passed on this code.
  Do not run the whole suites by hand. After a correction or a merge of `dev`, run it again: it only takes up what that changed.
- Before a release, the CI runs everything.
- Wait for a page or a server with a condition (`waitFor`, `curl --retry`), not a fixed `sleep`.

Also look at the changed screens in a browser. If a change to the API does not show: `docker compose restart backend`.
