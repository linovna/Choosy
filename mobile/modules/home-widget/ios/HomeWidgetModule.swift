import ExpoModulesCore
import ImageIO
import UniformTypeIdentifiers
import WidgetKit

/// Puts what the widget shows in the folder that the app shares with it. Its form is written in `src/widget/shown.ts`.
public class HomeWidgetModule: Module {
  /// In pixels: what a cover takes on the largest phone. A widget may only use little memory.
  private let side = 540
  /// One after the other: what is emptied when signing out stays empty.
  private let line = DispatchQueue(label: "app.choosy.widget")

  public func definition() -> ModuleDefinition {
    Name("HomeWidget")

    // `covers`: where each one is on the phone, by the name that `text` gives it.
    AsyncFunction("show") { (text: String, covers: [String: URL]) in
      guard let folder = self.folder else { return }
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      for (name, cover) in covers {
        let small = folder.appendingPathComponent(name)
        if !FileManager.default.fileExists(atPath: small.path) { self.shrink(cover, to: small) }
      }
      try Data(text.utf8).write(to: folder.appendingPathComponent("shown.json"), options: .atomic)
      for old in try FileManager.default.contentsOfDirectory(atPath: folder.path) where old != "shown.json" && covers[old] == nil {
        try FileManager.default.removeItem(at: folder.appendingPathComponent(old))
      }
      WidgetCenter.shared.reloadAllTimelines()
    }
    .runOnQueue(line)

    AsyncFunction("clear") {
      guard let folder = self.folder, FileManager.default.fileExists(atPath: folder.path) else { return }
      try FileManager.default.removeItem(at: folder)
      WidgetCenter.shared.reloadAllTimelines()
    }
    .runOnQueue(line)
  }

  /// Read again by the widget: `drawn/Shown.swift`. Written by the plugin in what describes the app.
  private var folder: URL? {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "WidgetAppGroup") as? String else { return nil }
    return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("widget")
  }

  private func shrink(_ cover: URL, to small: URL) {
    guard let source = CGImageSourceCreateWithURL(cover as CFURL, nil),
      let file = CGImageDestinationCreateWithURL(small as CFURL, UTType.jpeg.identifier as CFString, 1, nil)
    else { return }
    CGImageDestinationAddImageFromSource(file, source, 0, [kCGImageDestinationImageMaxPixelSize: side, kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
    CGImageDestinationFinalize(file)
  }
}
