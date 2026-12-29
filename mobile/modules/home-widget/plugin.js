const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod, withEntitlementsPlist, withInfoPlist, withXcodeProject } = require("expo/config-plugins");

const WORDS = require("./words");

/** The widget, a small program beside the app. `mobile/ios` is made again for each build: everything the widget needs is put there from here. */
const NAME = "ChoosyWidget";
const FONT = "BricolageGrotesque_700Bold.ttf";
const GROUPS = "com.apple.security.application-groups";

const plist = (content) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>${content}</dict></plist>
`;
const LANGUAGES = { en: (english) => english, fr: (english) => WORDS[english] };
const text = (key, value) => `<key>${key}</key><string>${value}</string>`;

const infoOf = (group) =>
  plist(
    [
      text("CFBundleDevelopmentRegion", "en"),
      text("CFBundleDisplayName", "Choosy"),
      text("CFBundleExecutable", "$(EXECUTABLE_NAME)"),
      text("CFBundleIdentifier", "$(PRODUCT_BUNDLE_IDENTIFIER)"),
      text("CFBundleInfoDictionaryVersion", "6.0"),
      text("CFBundleName", "$(PRODUCT_NAME)"),
      text("CFBundlePackageType", "XPC!"),
      text("CFBundleShortVersionString", "$(MARKETING_VERSION)"),
      text("CFBundleVersion", "$(CURRENT_PROJECT_VERSION)"),
      text("WidgetAppGroup", group),
      `<key>UIAppFonts</key><array><string>${FONT}</string></array>`,
      `<key>NSExtension</key><dict>${text("NSExtensionPointIdentifier", "com.apple.widgetkit-extension")}</dict>`,
    ].join(""),
  );

function writeFiles(target, group) {
  const source = path.join(__dirname, "drawn");
  const eyes = path.join(target, "Assets.xcassets", "Eyes.imageset");
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(eyes, { recursive: true });
  for (const file of fs.readdirSync(source)) fs.copyFileSync(path.join(source, file), path.join(target, file));
  fs.writeFileSync(path.join(target, "Info.plist"), infoOf(group));
  fs.writeFileSync(path.join(target, `${NAME}.entitlements`), plist(`<key>${GROUPS}</key><array><string>${group}</string></array>`));
  // The font and the logo have one source each.
  fs.copyFileSync(require.resolve(`@expo-google-fonts/bricolage-grotesque/700Bold/${FONT}`), path.join(target, FONT));
  fs.copyFileSync(path.join(__dirname, "../../../docs/brand/choosy-symbol.svg"), path.join(eyes, "eyes.svg"));
  for (const [language, said] of Object.entries(LANGUAGES)) {
    const folder = path.join(target, `${language}.lproj`);
    fs.mkdirSync(folder);
    fs.writeFileSync(path.join(folder, "Localizable.strings"), Object.keys(WORDS).map((words) => `${JSON.stringify(words)} = ${JSON.stringify(said(words))};\n`).join(""));
  }
  const info = { author: "xcode", version: 1 };
  fs.writeFileSync(path.join(target, "Assets.xcassets", "Contents.json"), JSON.stringify({ info }));
  fs.writeFileSync(path.join(eyes, "Contents.json"), JSON.stringify({ images: [{ filename: "eyes.svg", idiom: "universal" }], info, properties: { "preserves-vector-representation": true } }));
}

function addTarget(project, { bundleIdentifier, version, build, deploymentTarget }) {
  if (project.pbxTargetByName(NAME)) return;
  const { objects } = project.hash.project;
  // Without these two, the library adds no dependency, and says nothing.
  objects.PBXTargetDependency ??= {};
  objects.PBXContainerItemProxy ??= {};
  const target = project.addTarget(NAME, "app_extension", NAME, bundleIdentifier);

  const swift = fs.readdirSync(path.join(__dirname, "drawn"));
  const languages = Object.keys(LANGUAGES).map((language) => `${language}.lproj`);
  // Without its Info.plist: the library would take the one of the share menu for the same file.
  const group = project.addPbxGroup([...swift, "Assets.xcassets", FONT, ...languages], NAME, NAME);
  // The library does not know that these are folders.
  for (const file of Object.values(project.pbxFileReferenceSection())) if (languages.includes(file.path?.replaceAll('"', ""))) file.lastKnownFileType = "folder";
  const root = project.getFirstProject().firstProject.mainGroup;
  project.addToPbxGroup(group.uuid, root);
  project.addBuildPhase(swift, "PBXSourcesBuildPhase", "Sources", target.uuid);
  project.addBuildPhase([], "PBXFrameworksBuildPhase", "Frameworks", target.uuid);
  project.addBuildPhase(["Assets.xcassets", FONT, ...languages], "PBXResourcesBuildPhase", "Resources", target.uuid);

  const lists = project.pbxXCConfigurationList();
  const configurations = project.pbxXCBuildConfigurationSection();
  for (const { value } of lists[target.pbxNativeTarget.buildConfigurationList].buildConfigurations) {
    Object.assign(configurations[value].buildSettings, {
      ASSETCATALOG_COMPILER_GENERATE_SWIFT_ASSET_SYMBOL_EXTENSIONS: "NO",
      CODE_SIGN_ENTITLEMENTS: `"${NAME}/${NAME}.entitlements"`,
      CODE_SIGN_STYLE: "Automatic",
      CURRENT_PROJECT_VERSION: `"${build}"`,
      GENERATE_INFOPLIST_FILE: "NO",
      INFOPLIST_FILE: `"${NAME}/Info.plist"`,
      IPHONEOS_DEPLOYMENT_TARGET: `"${deploymentTarget}"`,
      MARKETING_VERSION: `"${version}"`,
      SWIFT_VERSION: "5.0",
      TARGETED_DEVICE_FAMILY: '"1"',
      ...(configurations[value].name === "Release" ? { SWIFT_COMPILATION_MODE: "wholemodule" } : { SWIFT_OPTIMIZATION_LEVEL: '"-Onone"' }),
    });
  }
}

module.exports = function withHomeWidget(config) {
  const { bundleIdentifier } = config.ios;
  // The one of the share menu too: `expo-sharing` names it so.
  const group = `group.${bundleIdentifier}`;
  config = withEntitlementsPlist(config, (config) => {
    config.modResults[GROUPS] = [...new Set([...(config.modResults[GROUPS] ?? []), group])];
    return config;
  });
  config = withInfoPlist(config, (config) => {
    config.modResults.WidgetAppGroup = group;
    return config;
  });
  config = withDangerousMod(config, [
    "ios",
    (config) => {
      writeFiles(path.join(config.modRequest.platformProjectRoot, NAME), group);
      return config;
    },
  ]);
  return withXcodeProject(config, (config) => {
    addTarget(config.modResults, {
      bundleIdentifier: `${bundleIdentifier}.widget`,
      version: config.version ?? "1.0.0",
      build: config.ios?.buildNumber ?? "1",
      deploymentTarget: config.ios?.deploymentTarget ?? "16.4",
    });
    return config;
  });
};
