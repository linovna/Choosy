import SwiftUI
import WidgetKit

@main
struct ChoosyWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "NextDuel", provider: Moments()) { Look(scene: $0.scene) }
      .configurationDisplayName("Next duel")
      .description("Two songs of your music. Which one do you prefer?")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
      .contentMarginsDisabled()
  }
}

struct Look: View {
  let scene: Scene
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group {
      switch family {
      case .accessoryCircular: Round(scene: scene)
      case .systemMedium: Wide(scene: scene)
      default: Small(scene: scene)
      }
    }
    .widgetURL(URL(string: "choosy://\(scene.opens)"))
  }
}

// MARK: - Sizes

private struct Small: View {
  let scene: Scene

  var body: some View {
    switch scene {
    case .duel(let duel, _, let isFlipped):
      Card(duel: duel, isFlipped: isFlipped).ground()
    case .week(let week):
      Squared { side, scale in
        Picture(image: Pictures.album(week, isUnderWords: true, side: side, scale: scale))
      }
      .overlay(alignment: .bottomLeading) {
        VStack(alignment: .leading, spacing: 2) {
          Note("Album of the week")
          Title(week.title, size: 19).lineLimit(2)
        }
        .padding(14)
      }
      .accessibilityElement(children: .combine)
      .ground()
    case .invite:
      VStack(alignment: .leading, spacing: 0) {
        Eyes(height: 34)
        Spacer(minLength: 6)
        Title("Which one do you prefer?", size: 20).lineLimit(3)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .padding(16)
      .ground()
    }
  }
}

private struct Wide: View {
  let scene: Scene
  private let margin: CGFloat = 14

  var body: some View {
    Group {
      switch scene {
      case .duel(let duel, let goal, let isFlipped):
        HStack(spacing: 16) {
          Card(duel: duel, isFlipped: isFlipped).clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
          VStack(alignment: .leading, spacing: 0) {
            Title("Which one do you prefer?", size: 20).lineLimit(3)
            Spacer(minLength: 6)
            Text(goal.title).font(.system(size: 14, weight: .semibold)).foregroundStyle(Colours.text).lineLimit(1)
            Note(goal.words).padding(.top, 1)
            Bar(goal: goal).padding(.top, 8)
          }
          .padding(.vertical, 3)
        }
      case .week(let week):
        HStack(spacing: 16) {
          Squared { side, scale in
            Picture(image: Pictures.album(week, isUnderWords: false, side: side, scale: scale))
          }
          .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
          VStack(alignment: .leading, spacing: 0) {
            Note("Album of the week")
            Title(week.title, size: 22).lineLimit(2).padding(.top, 3)
            Note(week.artist).padding(.top, 2)
            Spacer(minLength: 6)
            Pill("Rank it")
          }
          .padding(.vertical, 3)
        }
      case .invite:
        VStack(alignment: .leading, spacing: 0) {
          Eyes(height: 38)
          Spacer(minLength: 6)
          HStack(alignment: .bottom) {
            Title("Which one do you prefer?", size: 22).lineLimit(2)
            Spacer(minLength: 12)
            Pill("Start")
          }
        }
        .padding(4)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .padding(margin)
    .ground()
  }
}

/// On the lock screen: how far the next record is.
private struct Round: View {
  let scene: Scene

  var body: some View {
    ZStack {
      AccessoryWidgetBackground()
      if case .duel(_, let goal, _) = scene {
        Circle().inset(by: 3).stroke(.white.opacity(0.25), lineWidth: 5)
        Circle().inset(by: 3).trim(from: 0, to: max(0.03, goal.done)).stroke(.white, style: StrokeStyle(lineWidth: 5, lineCap: .round)).rotationEffect(.degrees(-90))
          .widgetAccentable()
        VStack(spacing: -2) {
          Text("\(goal.left)").font(.system(size: 21, weight: .bold, design: .rounded)).minimumScaleFactor(0.6)
          Text(goal.left == 1 ? "duel" : "duels").font(.system(size: 10, weight: .semibold))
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
  let duel: Duel
  let isFlipped: Bool

  var body: some View {
    Squared { side, scale in
      ZStack {
        Picture(image: Pictures.card(duel, isFlipped: isFlipped, side: side, scale: scale))
        ForEach(Array(duel.songs.prefix(2).enumerated()), id: \.offset) { n, song in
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
    .accessibilityLabel("Which one do you prefer? " + duel.songs.map(\.title).joined(separator: ", or "))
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
    Text(words)
      .font(.custom("BricolageGrotesque-Bold", fixedSize: size))
      .tracking(-0.025 * size)
      .lineSpacing(-0.12 * size)
      .minimumScaleFactor(0.6)
      .foregroundStyle(Colours.text)
      // A shadow would turn white as well.
      .shadow(color: .black.opacity(mode == .fullColor ? 0.45 : 0), radius: 6, y: 1)
  }
}

private struct Note: View {
  let words: String

  init(_ words: String) { self.words = words }

  var body: some View {
    Text(words).font(.system(size: 12.5, weight: .medium)).foregroundStyle(Colours.text.opacity(0.75)).lineLimit(1)
  }
}

private struct Bar: View {
  let goal: Goal

  var body: some View {
    GeometryReader { space in
      ZStack(alignment: .leading) {
        Capsule().fill(.white.opacity(0.2))
        Capsule().fill(Color(UIColor(hex: goal.colour))).frame(width: space.size.width * max(0.03, goal.done)).widgetAccentable()
      }
    }
    .frame(height: 4)
    .accessibilityHidden(true)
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
  /// The dark of the app, that the system takes away where it puts its own: a tint, glass, the phone lying on its side.
  @ViewBuilder func ground() -> some View {
    if #available(iOS 17, *) {
      containerBackground(for: .widget) { Color(Colours.page) }
    } else {
      frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(Colours.page))
    }
  }
}
