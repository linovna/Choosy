import AppIntents
import WidgetKit

enum Scene {
  /// `isFlipped`: the seam of a duel leans the other way, one out of two, as in the app. `hasOthers`: a button gives another one.
  case subject(Subject, isFlipped: Bool, hasOthers: Bool)
  /// Nobody is signed in: what Choosy is, and a way in.
  case invite

  var opens: String {
    switch self {
    case .subject(let subject, _, _): subject.opens
    case .invite: "/"
    }
  }
}

struct Moment: TimelineEntry {
  let date: Date
  let scene: Scene
  let goal: Goal?
}

/// The app is not needed for the widget to live: what it left takes turns, by the clock, so that opening the app often does not always bring
/// back the same one.
struct Moments: TimelineProvider {
  private static let hours = 3
  private static let aDay = 24 / hours
  /// Each moment is drawn ahead, and the system keeps the pictures: half a day at a time.
  private static let ahead = 4

  static func of(_ shown: Shown?, from now: Date, skipped: Int = 0, calendar: Calendar = .current) -> [Moment] {
    guard let shown else { return [Moment(date: now, scene: .invite, goal: nil)] }
    let midnight = calendar.startOfDay(for: now)
    let first = calendar.component(.hour, from: now) / hours
    return (0..<ahead).map { n in
      let turn = first + n
      let day = calendar.date(byAdding: .day, value: turn / aDay, to: midnight) ?? midnight
      let start = calendar.date(bySettingHour: turn % aDay * hours, minute: 0, second: 0, of: day) ?? day
      let date = n == 0 ? now : start
      return Moment(date: date, scene: scene(shown, at: date, turn: placeOf(day, calendar) * aDay + turn % aDay, day: placeOf(day, calendar), skipped: skipped), goal: shown.goal)
    }
  }

  private static func placeOf(_ day: Date, _ calendar: Calendar) -> Int {
    calendar.ordinality(of: .day, in: .era, for: day) ?? 0
  }

  /// One turn out of two is a duel. Moved by one each day: the duels do not always come at the same hours.
  private static func scene(_ shown: Shown, at date: Date, turn: Int, day: Int, skipped: Int) -> Scene {
    let place = turn + day
    let others = shown.others.filter { turn in turn.isAny ? !turn.subjects.isEmpty : turn.subjects.contains { $0.isTrue(at: date) } }
    if !shown.duels.isEmpty, place % 2 == 0 || others.isEmpty {
      let n = others.isEmpty ? place : place / 2
      return .subject(shown.duels[n % shown.duels.count], isFlipped: n % 2 == 1, hasOthers: false)
    }
    guard !others.isEmpty else { return .invite }
    let n = shown.duels.isEmpty ? place : place / 2
    let other = others[n % others.count]
    if other.isAny {
      return .subject(other.subjects[(n / others.count + skipped) % other.subjects.count], isFlipped: false, hasOthers: other.subjects.count > 1)
    }
    return other.subjects.first { $0.isTrue(at: date) }.map { .subject($0, isFlipped: false, hasOthers: false) } ?? .invite
  }

  func placeholder(in context: Context) -> Moment { Moment(date: .now, scene: .invite, goal: nil) }

  func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
    completion(Self.of(Shown.read(), from: .now, skipped: Skipped.count)[0])
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
    let moments = Self.of(Shown.read(), from: .now, skipped: Skipped.count)
    completion(Timeline(entries: moments, policy: moments.count > 1 ? .atEnd : .never))
  }
}

/// How many times another one was asked for. Beside what the app left, and gone with it: the app empties this folder of all but its own.
enum Skipped {
  private static var file: URL? { Shown.folder?.appendingPathComponent("skipped") }

  static var count: Int {
    file.flatMap { try? String(contentsOf: $0, encoding: .utf8) }.flatMap(Int.init) ?? 0
  }

  static func add() {
    guard let file else { return }
    try? String((count + 1) % 1000).write(to: file, atomically: true, encoding: .utf8)
  }
}

/// Runs without opening the app. The system draws the widget again afterwards.
@available(iOS 17, *)
struct AnotherOne: AppIntent {
  static let title: LocalizedStringResource = "Another one"
  static let isDiscoverable = false

  func perform() async throws -> some IntentResult {
    Skipped.add()
    return .result()
  }
}
