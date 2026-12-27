import { STAR, type EyeParts, type MascotOptions } from "@choosy/shared/mascot";

const SVG = "http://www.w3.org/2000/svg";

/** What the eyes need of the page they are in. `stars`: where those of a delighted mood are added. */
export function onPage(eyes: EyeParts<SVGElement>[], stars?: SVGGElement | null): Pick<MascotOptions, "star" | "view" | "isHidden"> {
  const group = eyes[0]?.group;
  return {
    view: () => {
      const matrix = group?.ownerSVGElement?.getScreenCTM?.();
      if (!matrix) return null;
      const { a, b, c, d, e, f } = matrix;
      return { a, b, c, d, e, f, width: window.innerWidth, height: window.innerHeight };
    },
    // Blurred behind a window: hardly seen, and each move would make the browser paint the blur again.
    isHidden: () => Boolean(group?.closest("[data-page-blur]")),
    star: stars
      ? (isWhite) => {
          const node = document.createElementNS(SVG, "path");
          node.setAttribute("d", STAR);
          node.setAttribute("fill", isWhite ? "var(--color-foreground)" : "var(--color-primary-text)");
          stars.append(node);
          return node;
        }
      : undefined,
  };
}
