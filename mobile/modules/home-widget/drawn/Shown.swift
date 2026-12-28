import Foundation

/// What the app left for the widget: `src/widget/shown.ts` makes it and says what each part is.
struct Shown: Decodable {
  let at: Double
  let goal: Goal?
  let duels: [Duel]
  let weeks: [Week]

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
  let colour: String
}

struct Duel: Decodable {
  let question: String
  /// Read aloud, in place of the card.
  let label: String
  let songs: [Song]
  let opens: String
}

struct Song: Decodable {
  let title: String
  let artist: String?
  /// How large its title may be, for a card of 1.
  let letters: Double
  let cover: String?
}

struct Week: Decodable {
  let from: Double
  let heading: String
  let action: String
  let title: String
  let artist: String
  let cover: String?
  let opens: String
}

/// What the widget says when the app has left nothing, in the language of the phone. All the rest comes from the app.
enum Alone {
  private static func said(_ english: String, _ french: String) -> String {
    let known = Locale.preferredLanguages.first { $0.hasPrefix("fr") || $0.hasPrefix("en") }
    return known?.hasPrefix("fr") == true ? french : english
  }

  static let question = said("Which one do you prefer?", "Lequel préfères-tu\u{202F}?")
  static let start = said("Start", "Commencer")
  /// Where one chooses a widget.
  static let name = said("Next duel", "Prochain duel")
  static let about = said("Two songs of your music. Which one do you prefer?", "Deux titres de ta musique. Lequel préfères-tu\u{202F}?")
}
