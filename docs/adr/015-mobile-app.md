# ADR-015: The mobile app in React Native, with Expo

2026-12-24 · Accepted

**Problem.** Choosy needs a real app on iPhone, then on Android, with the interfaces of each system. It will probably become the main
way to use Choosy, while features keep being tried on the web first: bringing them to the phone must stay easy, and the web must lose nothing.

**Decision.** React Native with Expo, in this repository, next to the site. It draws with the components of the system, the logic written in TypeScript for the web is
shared as it is, and one app serves both phones. The screens are written for the phone. The server and its API are the same for all.

**Price.** Each screen is made twice, once for the web and once for the phones. A layer stands between the app and the system: its updates have to be
followed, and what is new at Apple may come later. The heaviest animations have to be measured on a real phone, and a widget needs some Swift.

**Rejected.** The site wrapped in an app (Capacitor): the quickest, but it feels like a site, and Apple refuses those that are no more than that. SwiftUI, then
Kotlin: the best finish, but three interfaces to keep alike, and nothing of the web to reuse. Flutter: smooth, but it imitates the components of Apple, and
everything would be written again in Dart. Kotlin Multiplatform: the logic would be written again too. A second repository: a feature that touches
the server, the shared code and the app would be split in several changes.
