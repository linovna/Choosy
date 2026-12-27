# ADR-011: The server draws the preview of share links

2026-12-17 · Accepted

**Problem.** A share link is opened for the picture and the sentence a messaging app shows with it. These apps do not run
JavaScript: they would see the same empty page for every link, while no server draws pages here.

**Decision.** For their robots only, recognised by their user agent, `/i/{token}` and `/g/{code}` go to the backend, which answers a page without
content: a title, a sentence, and a picture, drawn with Pillow for a ranking. Everyone else gets the app. Someone mistaken for a robot finds a link.

**Price.** The list of robots is written twice, in `vercel.json` and `frontend/nginx.conf`, and one that is missing shows the
general preview. The routing can only be tested once online.

**Rejected.** Server-side rendering of the app: a second way to draw every page, for one link. The server for everyone, then a
redirection: a slower start for the visitors who matter most. The same picture for all links: nothing to be curious about.
