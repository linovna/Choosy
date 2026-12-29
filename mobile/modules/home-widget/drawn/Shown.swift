import Foundation

/// What the app left for the widget: `src/widget/shown.ts` makes it and says what each part is.
struct Shown: Decodable {
  let goal: Goal?
  let duels: [Subject]
  let others: [Turn]

  /// Shared by the app and the widget. Written by the app in `HomeWidgetModule.swift`.
  static let folder: URL? = {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "WidgetAppGroup") as? String else { return nil }
    return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("widget")
  }()

  /// Nothing before the first opening of the app, nor once signed out.
  static func read() -> Shown? {
    guard let file = folder?.appendingPathComponent("shown.json"), let data = try? Data(contentsOf: file) else { return nil }
    return try? JSONDecoder().decode(Shown.self, from: data)
  }
}

struct Goal: Decodable {
  let title: String
  let left: Int
  let unit: String
  let words: String
  let done: Double
}

struct Turn: Decodable {
  let kind: String?
  let isAny: Bool
  let subjects: [Subject]
}

struct Subject: Decodable {
  let heading: String
  let title: String
  let note: String
  let bar: Progress?
  let small: Words?
  /// Read aloud, in place of the picture.
  let label: String
  let songs: [Song]?
  let covers: [String]
  let opens: String
  let from: Double?
  let until: Double?
  let isDone: Bool?

  func isTrue(at date: Date) -> Bool {
    let ms = date.timeIntervalSince1970 * 1000
    return (from ?? -.infinity) <= ms && ms < (until ?? .infinity)
  }
}

struct Progress: Decodable {
  let done: Double
  let colour: String
}

struct Words: Decodable {
  let note: String
  let title: String
}

struct Song: Decodable {
  let title: String
  let artist: String?
  /// How large its title may be, for a card of 1.
  let letters: Double
  let cover: String?
}

/// What the widget says when the app has left nothing, in the language of the phone. All the rest comes from the app.
enum Alone {
  private static func said(_ english: String, _ french: String) -> String {
    let known = Locale.preferredLanguages.first { $0.hasPrefix("fr") || $0.hasPrefix("en") }
    return known?.hasPrefix("fr") == true ? french : english
  }

  static let question = said("Which one\ndo you prefer?", "Lequel\npréfères-tu\u{202F}?")
  static let start = said("Start", "Commencer")
  /// Where one chooses a widget.
  static let name = said("Your music", "Ta musique")
  static let about = said("Your next duel, your mix, an album to discover: it changes through the day.", "Ton prochain duel, ton mix, un album à découvrir\u{202F}: il change au fil de la journée.")
  static let another = said("Another one", "Un autre")
}
