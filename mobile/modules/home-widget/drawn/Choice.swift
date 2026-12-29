import AppIntents
import WidgetKit

/// What one asks a widget to show, with a long touch on it. The words are in `../words.js`: the system draws that page, in the language of the phone.
enum Choice: String, AppEnum {
  case varied, duels, week, mix, discovery

  static let typeDisplayRepresentation: TypeDisplayRepresentation = "What it shows"
  static let caseDisplayRepresentations: [Choice: DisplayRepresentation] = [
    .varied: "Through the day",
    .duels: "Duels",
    .week: "Album of the week",
    .mix: "Your mix",
    .discovery: "To discover",
  ]

  /// Nil: all of it.
  func among(_ shown: Shown) -> Shown? {
    switch self {
    case .varied: nil
    case .duels: Shown(goal: shown.goal, duels: shown.duels, others: [])
    default: Shown(goal: shown.goal, duels: [], others: shown.others.filter { $0.kind == rawValue })
    }
  }
}

@available(iOS 17, *)
struct Chosen: WidgetConfigurationIntent {
  static let title: LocalizedStringResource = "What it shows"
  static let isDiscoverable = false

  @Parameter(title: "Show", default: .varied)
  var choice: Choice

  /// The ring of the lock screen has nothing to choose.
  static var parameterSummary: some ParameterSummary {
    When(widgetFamily: .equalTo, .accessoryCircular) {
      Summary()
    } otherwise: {
      Summary { \.$choice }
    }
  }
}

@available(iOS 17, *)
struct ChosenMoments: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> Moment { Moment(date: .now, scene: .invite, goal: nil) }

  func snapshot(for chosen: Chosen, in context: Context) async -> Moment { Moments.now(chosen.choice)[0] }

  func timeline(for chosen: Chosen, in context: Context) async -> Timeline<Moment> { Moments.timeline(chosen.choice) }
}
