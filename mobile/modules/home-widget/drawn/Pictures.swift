import SwiftUI

/// The colours of `src/design/theme.ts` that a widget needs.
enum Colours {
  static let page = UIColor(hex: "#0f0d13")
  static let raised = UIColor(hex: "#29272e")
  static let ground = LinearGradient(colors: [Color(UIColor(hex: "#2a282f")), Color(UIColor(hex: "#1b1a1f"))], startPoint: .top, endPoint: .bottom)
  static let text = Color(UIColor(hex: "#fdfcfe"))
}

extension UIColor {
  convenience init(hex: String) {
    let value = Int(hex.dropFirst(), radix: 16) ?? 0xFFFFFF
    self.init(red: CGFloat(value >> 16 & 255) / 255, green: CGFloat(value >> 8 & 255) / 255, blue: CGFloat(value & 255) / 255, alpha: 1)
  }
}

/// Each is drawn as one picture, its shades included: when the phone gives its widgets one tint, whatever is not a picture turns white.
enum Pictures {
  private static func cover(_ name: String?) -> UIImage? {
    guard let name, let path = Shown.folder?.appendingPathComponent(name).path else { return nil }
    return UIImage(contentsOfFile: path)
  }

  private static func draw(_ size: CGSize, scale: CGFloat, _ actions: (CGContext) -> Void) -> UIImage {
    let format = UIGraphicsImageRendererFormat()
    format.scale = scale
    format.opaque = true
    format.preferredRange = .standard
    return UIGraphicsImageRenderer(size: size, format: format).image { actions($0.cgContext) }
  }

  private static func fill(_ box: CGRect, with image: UIImage?) {
    guard let image, image.size.width > 0, image.size.height > 0 else { return }
    let scale = max(box.width / image.size.width, box.height / image.size.height)
    let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
    image.draw(in: CGRect(x: box.midX - size.width / 2, y: box.midY - size.height / 2, width: size.width, height: size.height))
  }

  private static func shade(_ alphas: [CGFloat], at places: [CGFloat]) -> CGGradient? {
    let colours = alphas.map { UIColor(red: 10 / 255, green: 8 / 255, blue: 14 / 255, alpha: $0).cgColor }
    return CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colours as CFArray, locations: places)
  }

  /// The card of the app at rest: `src/duel/picture.tsx`.
  static func card(_ songs: [Song], isFlipped: Bool, side: CGFloat, scale: CGFloat) -> UIImage {
    draw(CGSize(width: side, height: side), scale: scale) { context in
      Colours.page.setFill()
      context.fill(CGRect(x: 0, y: 0, width: side, height: side))
      let lean = side * (isFlipped ? -0.16 : 0.16)
      let slip = side * 0.045
      for (n, song) in songs.prefix(2).enumerated() {
        let seam = side / 2 + (n == 0 ? -1 : 1)
        let edge = side * (n == 0 ? -0.5 : 1.5)
        context.saveGState()
        context.addLines(between: [CGPoint(x: seam + lean, y: 0), CGPoint(x: edge, y: 0), CGPoint(x: edge, y: side), CGPoint(x: seam - lean, y: side)])
        context.closePath()
        context.clip()
        Colours.raised.setFill()
        context.fill(CGRect(x: 0, y: 0, width: side, height: side))
        fill(CGRect(x: 0, y: -slip, width: side, height: side + 2 * slip).offsetBy(dx: 0, dy: n == 0 ? -slip : slip), with: cover(song.cover))
        // Darker than in the app, the letters are small: all of it a little, then behind the title, in the corner that the seam leaves free.
        UIColor(red: 10 / 255, green: 8 / 255, blue: 14 / 255, alpha: 0.32).setFill()
        context.fill(CGRect(x: 0, y: 0, width: side, height: side))
        if let shade = shade([0.62, 0.42, 0], at: [0, 0.5, 1]) {
          context.translateBy(x: n == 0 ? 0 : side, y: (n == 0) == isFlipped ? side : 0)
          context.scaleBy(x: 1, y: 0.75)
          context.drawRadialGradient(shade, startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: side, options: [])
        }
        context.restoreGState()
      }
    }
  }

  /// One, or four in its place. `isUnderWords`: dark at the bottom, where the words are.
  static func covers(_ names: [String], isUnderWords: Bool, side: CGFloat, scale: CGFloat) -> UIImage {
    draw(CGSize(width: side, height: side), scale: scale) { context in
      Colours.raised.setFill()
      context.fill(CGRect(x: 0, y: 0, width: side, height: side))
      let isFour = names.count == 4
      let part = isFour ? side / 2 : side
      for (n, name) in names.prefix(isFour ? 4 : 1).enumerated() {
        let box = CGRect(x: CGFloat(n % 2) * part, y: CGFloat(n / 2) * part, width: part, height: part)
        context.saveGState()
        context.clip(to: box)
        fill(box, with: cover(name))
        context.restoreGState()
      }
      if isUnderWords, let shade = shade([0, 0.72, 0.94], at: [0, 0.5, 1]) {
        context.drawLinearGradient(shade, start: CGPoint(x: 0, y: side * 0.2), end: CGPoint(x: 0, y: side), options: [])
      }
    }
  }
}
