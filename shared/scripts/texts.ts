/**
 * The texts of the apps, read in their code: those that go through `t`, `tn`, `plural` or `phrase`, and those that do not yet.
 * `node shared/scripts/texts.ts mobile/src/home` lists what is left to translate there; docs/french.md says how.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The pages of who runs Choosy and of who builds it, the articles written whole in each language, the drawings, and what the French is made with. */
const NEVER = /^(frontend\/src\/(pages\/how-it-works-(maths|tastes)|components\/how-it-works-references|pages\/admin|components\/admin-|lib\/admin|components\/count|test\/)|mobile\/src\/(app\/workshop|app\/admin|admin|test)\/|shared\/src\/(admin|fr\/|i18n|trophies\/(?!skins)|eyes\/(?!names)))/;
/** At the end of a line that only looks like a text. */
const NOT_SHOWN = "// not shown";
/** Said the same in both languages. */
const NAMES = /^(Choosy|Deezer|Instagram|TikTok|Snapchat|Spotify|YouTube|Apple|GitHub|Elo|OK|Français|English)$/;

export interface Text {
  line: number;
  text: string;
}
export interface Source {
  path: string;
  /** What it asks in French, and whether that has one form or two. */
  keys: (Text & { isCounted: boolean })[];
  /** Shown as they are. */
  plain: Text[];
  /** What the French could never be found for. */
  wrong: Text[];
}

function files(folder: string): string[] {
  return readdirSync(join(ROOT, folder), { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile() && /(?<!\.test|\.d)\.tsx?$/.test(file.name))
    .map((file) => relative(ROOT, join(file.parentPath, file.name)))
    .filter((path) => !NEVER.test(path))
    .sort();
}

export const sources = (): Source[] => ["shared/src", "mobile/src", "frontend/src"].flatMap(files).map((path) => read(path, readFileSync(join(ROOT, path), "utf8")));

const SAYS = new Set(["t", "tn", "plural", "phrase"]);
/** What they give depends on the language: not to be kept. */
const CHANGES = new Set(["t", "tn", "plural", "percent", "exact", "compact", "decimal", "nth", "namesOf", "allOf", "formatDaysAgo", "formatMonth", "formatSince", "formatDay", "formatShortDay", "formatPlaylistDuration"]);
/** Whose text is always seen, or heard. */
const LABELS = /^(title|label|alt|placeholder|note|hint|detail|help|body|text|message|aria-label|aria-description|aria-roledescription|accessibilityLabel|accessibilityHint)$/;
/** Whose text never is. */
const TECHNICAL = /(^(class|className|style|key|id|href|to|src|d|type|role|kind|variant|size|transform|viewBox|points|fill|stroke|rel|target|autoComplete|inputMode|fontFamily|animation|transition|background|path|headers|font|filter|mask|boxShadow|gridTemplate.*|will-change)$|ClassName$)/;
const QUIET_CALLS = /^(cn|cva|clsx|includes|startsWith|endsWith|replace|replaceAll|split|join|test|matches|matchMedia|querySelector|querySelectorAll|closest|getItem|setItem|getItemSync|setItemSync|getContext|createElement|createElementNS|addEventListener|request|require|css|connect|DisplayNames)$/;

const hasWord = (text: string) => /\p{L}{2}/u.test(text.replace(/&\w+;|px\b/g, ""));
/** Read alone, without what is around: "Your music", "Sign in", and not "flex-col" or "M4 12". */
const isSentence = (text: string) => /^[“«]?(\p{Lu}[\p{Ll}’']+|I|A)([ .,:?!…”»]|$)/u.test(text.trim()) || (/^[\p{Ll}’',]+( [\p{L}\d’',.?!{}…]+)+$/u.test(text.trim()) && / /.test(text.trim()));

export function read(path: string, code: string): Source {
  const file = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const source: Source = { path, keys: [], plain: [], wrong: [] };
  const at = (node: ts.Node, text: string): Text => ({ line: file.getLineAndCharacterOfPosition(node.getStart()).line + 1, text });

  /** What the file calls `t`: a track, often, when it does not come from here. */
  const imported = new Set(
    file.statements.flatMap((statement) =>
      ts.isImportDeclaration(statement) && /(^|\/)(i18n|format)$/.test((statement.moduleSpecifier as ts.StringLiteral).text) && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)
        ? statement.importClause.namedBindings.elements.map((element) => element.name.text)
        : [],
    ),
  );
  if (path === "shared/src/format.ts") imported.add("plural").add("tn");

  const lines = code.split("\n");
  const show = (node: ts.Node, text: string) => {
    const seen = at(node, text);
    if (!lines[seen.line - 1]!.includes(NOT_SHOWN)) source.plain.push(seen);
  };

  /** The sentences that an argument may be, or null when only running the code would tell. */
  function written(node: ts.Expression | undefined): string[] | null {
    if (!node) return null;
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isParenthesizedExpression(node)) return written(node.expression);
    if (!ts.isConditionalExpression(node)) return null;
    const [yes, no] = [written(node.whenTrue), written(node.whenFalse)];
    return yes && no && [...yes, ...no];
  }

  function called(node: ts.CallExpression, name: string) {
    let up: ts.Node | undefined = node.parent;
    while (up && !ts.isFunctionLike(up) && !ts.isClassDeclaration(up)) up = up.parent;
    if (!up && CHANGES.has(name)) source.wrong.push(at(node, `${node.getText()}: read once, when the module loads. Use a function, or \`phrase\``));
    if (!SAYS.has(name)) return;
    const [first, second, third] = node.arguments;
    if (name === "t" || name === "phrase") {
      const keys = written(first);
      if (keys) source.keys.push(...keys.map((key) => ({ ...at(node, key), isCounted: false })));
      // Otherwise the types only let a `phrase` in, whose sentence is read where it is written.
      else if (!first || ts.isTemplateExpression(first) || name === "phrase") source.wrong.push(at(node, `${node.getText()}: the values go in braces, given apart`));
    } else {
      const [one, many] = name === "tn" ? [written(second), written(third)] : [written(second), third ? written(third) : written(second)?.map((word) => `${word}s`)];
      if (one && many) source.keys.push(...many.map((key) => ({ ...at(node, name === "tn" ? key : `{n} ${key}`), isCounted: true })));
      else if (path !== "shared/src/format.ts") source.wrong.push(at(node, `${node.getText()}: the words are not written there`));
    }
  }

  /** `isSeen`: where any word is shown. Elsewhere, only what reads as a sentence. */
  function visit(node: ts.Node, isSeen: boolean): void {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node) || ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) return;
    if (ts.isJsxText(node)) {
      if (hasWord(node.text) && !NAMES.test(node.text.trim())) show(node, node.text.replace(/\s+/g, " ").trim());
      return;
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      const text = ts.isTemplateExpression(node) ? node.head.text + node.templateSpans.map((span) => `{…}${span.literal.text}`).join("") : node.text;
      const words = text.replaceAll("{…}", "");
      if (hasWord(words) && !NAMES.test(words.trim()) && (isSeen || isSentence(text.replaceAll("{…}", "0")) || (text !== words && isSentence(words.replace(/^\W+/, ""))))) show(node, text);
      if (ts.isTemplateExpression(node)) node.templateSpans.forEach((span) => visit(span.expression, isSeen && !ts.isCallExpression(span.expression)));
      return;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const names = node.properties.map((property) => property.name?.getText());
      // A song, an album; not a table of what they are sorted by.
      if (names.includes("title") && names.includes("artist")) return node.properties.forEach((property) => (!/^(title|artist)$/.test(property.name?.getText() ?? "") || (ts.isPropertyAssignment(property) && ts.isObjectLiteralExpression(property.initializer))) && visit(property, false));
    }
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText();
      if (TECHNICAL.test(name) || !node.initializer) return node.initializer && ts.isJsxExpression(node.initializer) ? visitInside(node.initializer) : undefined;
      return visit(node.initializer, LABELS.test(name));
    }
    if (ts.isPropertyAssignment(node)) {
      const name = node.name.getText().replace(/["']/g, "");
      return TECHNICAL.test(name) ? visitInside(node.initializer) : visit(node.initializer, false);
    }
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.InKeyword].includes(node.operatorToken.kind)) return visitInside(node);
    if (ts.isBinaryExpression(node)) {
      visit(node.left, isSeen && node.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken);
      return visit(node.right, isSeen);
    }
    if (ts.isConditionalExpression(node)) {
      visit(node.condition, false);
      visit(node.whenTrue, isSeen);
      return visit(node.whenFalse, isSeen);
    }
    if (ts.isCaseClause(node)) return node.statements.forEach((statement) => visit(statement, false));
    if (ts.isElementAccessExpression(node)) return visit(node.expression, false);
    // For whoever writes the code.
    if (ts.isThrowStatement(node) && node.expression && ts.isNewExpression(node.expression) && node.expression.expression.getText() === "Error") return;
    if (ts.isCallExpression(node)) {
      const name = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : node.expression.getText();
      const isOurs = ts.isIdentifier(node.expression) && imported.has(name);
      if (isOurs) called(node, name);
      visit(node.expression, false);
      const rest = isOurs && SAYS.has(name) ? node.arguments.filter((argument) => written(argument) === null) : node.arguments;
      return rest.forEach((argument) => (QUIET_CALLS.test(name) ? visitInside(argument) : visit(argument, false)));
    }
    // `<Count n={…} one="duel" />` is a `plural`.
    if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText() === "Count") {
      const word = (name: string) => {
        const given = node.attributes.properties.find((property) => property.name?.getText() === name);
        const value = given && ts.isJsxAttribute(given) ? given.initializer : undefined;
        return value && (ts.isJsxExpression(value) ? written(value.expression) : written(value as ts.StringLiteral));
      };
      const [one, many] = [word("one"), word("many")];
      if (one) source.keys.push(...(many ?? one.map((text) => `${text}s`)).map((text) => ({ ...at(node, `{n} ${text}`), isCounted: true })));
      else source.wrong.push(at(node, `${node.getText()}: the words are not written there`));
      return;
    }
    const passesOn = ts.isJsxExpression(node) || ts.isParenthesizedExpression(node);
    ts.forEachChild(node, (child) => visit(child, passesOn ? isSeen : (ts.isJsxElement(node) || ts.isJsxFragment(node)) && ts.isJsxExpression(child)));
  }

  /** Something that is not shown may still hold a function that says something. */
  function visitInside(node: ts.Node): void {
    if (ts.isStringLiteralLike(node)) return;
    if (ts.isFunctionLike(node) || ts.isCallExpression(node)) return visit(node, false);
    ts.forEachChild(node, visitInside);
  }

  visit(file, false);
  return source;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Not through `french.ts`, whose imports only a bundler follows.
  const french = readdirSync(join(ROOT, "shared/src/fr")).filter((name) => name !== "french.ts");
  const said = new Set((await Promise.all(french.map((name) => import(`../src/fr/${name}`)))).flatMap((area: object) => Object.values(area).flatMap(Object.keys)));
  const [place = ""] = process.argv.slice(2);
  for (const { path, plain, wrong, keys } of sources().filter(({ path }) => path.startsWith(place))) {
    const missing = keys.filter(({ text }) => !said.has(text)).map(({ line, text }) => ({ line, text: `no French: ${text}` }));
    for (const { line, text } of [...plain, ...wrong, ...missing].sort((a, b) => a.line - b.line)) console.log(`${path}:${line}  ${text}`);
  }
}
