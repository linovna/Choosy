import WidgetKit

enum Scene {
  /// `isFlipped`: the seam leans the other way, one duel out of two, as in the app.
  case duel(Duel, Goal, isFlipped: Bool)
  case week(Week)
  /// Nobody is signed in: what Choosy is, and a way in.
  case invite

  var opens: String {
    switch self {
    case .duel(let duel, _, _): duel.opens
    case .week(let week): week.opens
    case .invite: "/"
    }
  }
}

struct Moment: TimelineEntry {
  let date: Date
  let scene: Scene
}

/// The app is not needed for the widget to live: the duels it left take turns, and the album changes on Monday.
struct Moments: TimelineProvider {
  private static let turn: TimeInterval = 3 * 3600
  /// Each moment is drawn ahead, and the system keeps the pictures: half a day at a time.
  private static let ahead = 4

  static func of(_ shown: Shown?, from now: Date) -> [Moment] {
    guard let shown else { return [Moment(date: now, scene: .invite)] }
    if let goal = shown.goal, !shown.duels.isEmpty {
      let start = Date(timeIntervalSince1970: shown.at / 1000)
      let first = max(0, Int(now.timeIntervalSince(start) / turn))
      return (first..<first + ahead).map { n in
        Moment(date: max(now, start + Double(n) * turn), scene: .duel(shown.duels[n % shown.duels.count], goal, isFlipped: n % 2 == 1))
      }
    }
    let weeks = shown.weeks.map { Moment(date: Date(timeIntervalSince1970: $0.from / 1000), scene: .week($0)) }
    let current = weeks.last { $0.date <= now } ?? weeks.first
    guard let current else { return [Moment(date: now, scene: .invite)] }
    return [Moment(date: now, scene: current.scene)] + weeks.filter { $0.date > now }
  }

  func placeholder(in context: Context) -> Moment { Moment(date: .now, scene: .invite) }

  func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
    completion(Self.of(Shown.read(), from: .now)[0])
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
    let moments = Self.of(Shown.read(), from: .now)
    if case .duel = moments[0].scene { completion(Timeline(entries: moments, policy: .atEnd)) } else { completion(Timeline(entries: moments, policy: .never)) }
  }
}
