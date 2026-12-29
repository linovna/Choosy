import SwiftUI
import WidgetKit

@main
struct ChoosyWidget: Widget {
  var body: some WidgetConfiguration {
    configuration()
      .configurationDisplayName(Alone.name)
      .description(Alone.about)
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
      .contentMarginsDisabled()
  }

  /// Before iOS 17, there is nothing to choose. The same name for both: a widget already there stays when the phone is updated.
  private func configuration() -> some WidgetConfiguration {
    let name = "NextDuel"
    if #available(iOS 17, *) {
      return AppIntentConfiguration(kind: name, intent: Chosen.self, provider: ChosenMoments()) { Look(moment: $0) }
    } else {
      return StaticConfiguration(kind: name, provider: Moments()) { Look(moment: $0) }
    }
  }
}

struct Look: View {
  let moment: Moment
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group {
      switch family {
      case .accessoryCircular: Round(goal: moment.goal)
      case .systemMedium: Wide(scene: moment.scene)
      default: Small(scene: moment.scene)
      }
    }
    .widgetURL(URL(string: "choosy://\(family == .accessoryCircular && moment.goal == nil ? "/" : moment.scene.opens)"))
  }
}

// MARK: - Sizes

private struct Small: View {
  let scene: Scene

  var body: some View {
    switch scene {
    case .subject(let subject, let isFlipped, let hasOthers):
      if let words = subject.small {
        Squared { side, scale in
          Picture(image: Pictures.covers(subject.covers, isUnderWords: true, side: side, scale: scale))
        }
        .overlay(alignment: .bottom) {
          HStack(alignment: .bottom, spacing: 8) {
            VStack(alignment: .leading, spacing: 2) {
              Note(words.note, opacity: 0.92)
              Title(words.title, size: 19).lineLimit(2)
              if let bar = subject.bar { Bar(progress: bar).padding(.top, 5) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            if hasOthers { Another() }
          }
          .padding(14)
        }
        .ground()
      } else {
        Card(subject: subject, isFlipped: isFlipped).ground()
      }
    case .invite:
      VStack(alignment: .leading, spacing: 0) {
        Eyes(height: 34)
        Spacer(minLength: 6)
        Title(Alone.question, size: 20).lineLimit(2)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .padding(16)
      .ground()
    }
  }
}

/// The picture on the left, as large as it can be without touching the edges; what it is about at the top, and what goes with it at the bottom.
private struct Wide: View {
  let scene: Scene
  private let margin: CGFloat = 11

  /// The words fill their side on every phone: they follow the height of the widget, 158 on most.
  var body: some View {
    GeometryReader { space in drawn(space.size.height / 158) }.ground()
  }

  private func drawn(_ unit: CGFloat) -> some View {
    Group {
      switch scene {
      case .subject(let subject, let isFlipped, let hasOthers):
        HStack(spacing: 15 * unit) {
          Group {
            if subject.songs != nil {
              Card(subject: subject, isFlipped: isFlipped)
            } else {
              Squared { side, scale in
                Picture(image: Pictures.covers(subject.covers, isUnderWords: false, side: side, scale: scale))
              }
              .accessibilityHidden(true)
            }
          }
          .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
          VStack(alignment: .leading, spacing: 0) {
            Title(subject.heading, size: 23 * unit).lineLimit(2)
            Spacer(minLength: 6)
            HStack(alignment: .bottom, spacing: 8) {
              Named(subject: subject, unit: unit)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityElement(children: .combine)
              if hasOthers { Another() }
            }
            if let bar = subject.bar { Bar(progress: bar, height: 5 * unit).padding(.top, 9 * unit) }
          }
          .padding(.vertical, 5 * unit)
          .padding(.trailing, 5 * unit)
        }
      case .invite:
        VStack(alignment: .leading, spacing: 0) {
          Eyes(height: 38)
          Spacer(minLength: 6)
          HStack(alignment: .bottom) {
            Title(Alone.question, size: 22).lineLimit(2)
            Spacer(minLength: 12)
            Pill(Alone.start)
          }
        }
        .padding(7)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .padding(margin)
  }
}

/// On the lock screen: how far the next record is.
private struct Round: View {
  let goal: Goal?

  var body: some View {
    ZStack {
      AccessoryWidgetBackground()
      if let goal {
        Circle().inset(by: 3).stroke(.white.opacity(0.25), lineWidth: 5)
        Circle().inset(by: 3).trim(from: 0, to: max(0.03, goal.done)).stroke(.white, style: StrokeStyle(lineWidth: 5, lineCap: .round)).rotationEffect(.degrees(-90))
          .widgetAccentable()
        VStack(spacing: -2) {
          Text("\(goal.left)").font(.system(size: 21, weight: .bold, design: .rounded)).minimumScaleFactor(0.6)
          Text(goal.unit).font(.system(size: 10, weight: .semibold))
        }
        .padding(.horizontal, 10)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(goal.title), \(goal.words)")
      } else {
        Eyes(height: 22)
      }
    }
    .ground()
  }
}

// MARK: - Pieces

/// The two songs of a duel, as the app shows them.
private struct Card: View {
  let subject: Subject
  let isFlipped: Bool

  var body: some View {
    Squared { side, scale in
      ZStack {
        Picture(image: Pictures.card(subject.songs ?? [], isFlipped: isFlipped, side: side, scale: scale))
        ForEach(Array((subject.songs ?? []).prefix(2).enumerated()), id: \.offset) { n, song in
          let isLow = (n == 0) == isFlipped
          VStack(alignment: n == 0 ? .leading : .trailing, spacing: 1) {
            Title(song.title, size: max(song.letters, 0.07) * side).lineLimit(4)
            if let artist = song.artist {
              Text(artist).font(.system(size: max(10, side * 0.066), weight: .semibold)).foregroundStyle(Colours.text).lineLimit(1)
            }
          }
          .multilineTextAlignment(n == 0 ? .leading : .trailing)
          .frame(width: side * 0.53, alignment: n == 0 ? .leading : .trailing)
          .padding(side * 0.075)
          .frame(width: side, height: side, alignment: Alignment(horizontal: n == 0 ? .leading : .trailing, vertical: isLow ? .bottom : .top))
        }
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(subject.label)
  }
}

/// Gives the side of the largest square that fits.
private struct Squared<Content: View>: View {
  @ViewBuilder let content: (_ side: CGFloat, _ scale: CGFloat) -> Content
  @Environment(\.displayScale) private var scale

  var body: some View {
    GeometryReader { space in
      let side = max(space.size.width, 1)
      content(side, scale).frame(width: side, height: side).position(x: space.size.width / 2, y: space.size.height / 2)
    }
    .aspectRatio(1, contentMode: .fit)
  }
}

/// Keeps its colours when the phone gives a tint to its widgets, as Apple asks for the cover of an album.
private struct Picture: View {
  let image: UIImage

  var body: some View {
    if #available(iOS 18, *) {
      Image(uiImage: image).resizable().widgetAccentedRenderingMode(.fullColor)
    } else {
      Image(uiImage: image).resizable()
    }
  }
}

private struct Eyes: View {
  let height: CGFloat

  var body: some View {
    Group {
      if #available(iOS 18, *) {
        Image("Eyes").resizable().widgetAccentedRenderingMode(.fullColor)
      } else {
        Image("Eyes").resizable()
      }
    }
    .aspectRatio(contentMode: .fit)
    .frame(height: height)
    .accessibilityLabel("Choosy")
  }
}

private struct Title: View {
  let words: String
  let size: CGFloat
  @Environment(\.widgetRenderingMode) private var mode

  init(_ words: String, size: CGFloat) {
    self.words = words
    self.size = size
  }

  var body: some View {
    // "préfères-tu" stays whole: nothing breaks around a hyphen.
    Text(words.replacingOccurrences(of: "-", with: "\u{2060}-\u{2060}"))
      .font(.custom("BricolageGrotesque-Bold", fixedSize: size))
      .tracking(-0.025 * size)
      .lineSpacing(-0.12 * size)
      .minimumScaleFactor(0.6)
      .foregroundStyle(Colours.text)
      // A shadow would turn white as well.
      .shadow(color: .black.opacity(mode == .fullColor ? 0.45 : 0), radius: 6, y: 1)
  }
}

/// What it is about, and the note under it. Never on two lines: smaller, then cut. The note, small already, loses less than the title so that it
/// can still be read, and is never the larger of the two.
private struct Named: View {
  let subject: Subject
  let unit: CGFloat

  var body: some View {
    ViewThatFits(in: .horizontal) {
      ForEach([1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7], id: \.self) { words(title: 16 * $0, note: min(13.5 * (0.6 + 0.4 * $0), 16 * $0)) }
    }
  }

  private func words(title: CGFloat, note: CGFloat) -> some View {
    VStack(alignment: .leading, spacing: 2 * unit) {
      Text(subject.title).font(.system(size: title * unit, weight: .semibold)).foregroundStyle(Colours.text).lineLimit(1)
      Note(subject.note, size: note * unit)
    }
  }
}

private struct Note: View {
  let words: String
  let size: CGFloat
  let opacity: Double

  init(_ words: String, size: CGFloat = 12.5, opacity: Double = 0.72) {
    self.words = words
    self.size = size
    self.opacity = opacity
  }

  var body: some View {
    Text(words).font(.system(size: size, weight: .medium)).foregroundStyle(Colours.text.opacity(opacity)).lineLimit(1).minimumScaleFactor(0.8)
  }
}

private struct Bar: View {
  let progress: Progress
  var height: CGFloat = 4

  var body: some View {
    GeometryReader { space in
      ZStack(alignment: .leading) {
        Capsule().fill(.white.opacity(0.2))
        Capsule().fill(Color(UIColor(hex: progress.colour))).frame(width: space.size.width * max(0.03, progress.done)).widgetAccentable()
      }
    }
    .frame(height: height)
    .accessibilityHidden(true)
  }
}

/// Another discovery, without opening the app. Before iOS 17, a widget has no button.
private struct Another: View {
  var body: some View {
    if #available(iOS 17, *) {
      Button(intent: AnotherOne()) {
        Image(systemName: "arrow.clockwise").font(.system(size: 15, weight: .semibold)).foregroundStyle(Colours.text)
          .frame(width: 40, height: 40)
          .background(Circle().fill(.white.opacity(0.18)))
      }
      .buttonStyle(.plain)
      .accessibilityLabel(Alone.another)
    }
  }
}

/// Looks like the button of the app. The whole widget is one touch.
private struct Pill: View {
  let words: String
  @Environment(\.widgetRenderingMode) private var mode

  init(_ words: String) { self.words = words }

  var body: some View {
    Text(words)
      .font(.system(size: 14, weight: .semibold))
      .foregroundStyle(mode == .fullColor ? Color(Colours.page) : Colours.text)
      .padding(.horizontal, 16)
      .padding(.vertical, 7)
      .background(Capsule().fill(.white.opacity(mode == .fullColor ? 1 : 0.22)))
      .fixedSize()
  }
}

private extension View {
  /// The same dark for every cover, that the system takes away where it puts its own: a tint, glass, the phone lying on its side.
  @ViewBuilder func ground() -> some View {
    if #available(iOS 17, *) {
      containerBackground(for: .widget) { Colours.ground }
    } else {
      frame(maxWidth: .infinity, maxHeight: .infinity).background(Colours.ground)
    }
  }
}
