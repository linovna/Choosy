import { act, fireEvent, render } from "@testing-library/react";
import { createRef } from "react";
import { Logo } from "@/components/brand";
import { MascotSymbol, type MascotHandle } from "@/components/mascot";

const pupil = (root: HTMLElement) => root.querySelector("circle.fill-page")!.getAttribute("cx");

describe("the mascot on a page", () => {
  // Half-way random: no drift of the gaze, and the eyes' own moods come late.
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
  });
  afterEach(() => void vi.useRealTimers());

  it("a page points the eyes of the symbol, then lets them go", async () => {
    const eyes = createRef<MascotHandle>();
    const { container, getByRole, unmount } = render(<MascotSymbol ref={eyes} />);
    expect(getByRole("img", { name: "Choosy" })).toBeInTheDocument();
    const rest = pupil(container);
    act(() => eyes.current!.hold([-0.8, 0.6]));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(Number(pupil(container))).toBeLessThan(0);
    act(() => eyes.current!.hold(null));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(pupil(container)).toBe(rest);
    unmount();
  });

  it("a delight throws stars, drawn at their size, and leaves none behind", async () => {
    const eyes = createRef<MascotHandle>();
    const { container, unmount } = render(<MascotSymbol ref={eyes} />);
    const stars = () => [...container.querySelectorAll("path[fill^='var(']")];
    act(() => eyes.current!.play("delight"));
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(stars().some((star) => Number(star.getAttribute("opacity")) > 0.5 && /scale\([1-9]/.test(star.getAttribute("transform")!))).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(stars()).toHaveLength(0);
    unmount();
  });

  it("a click on the name makes the eyes react, most often with a jump", async () => {
    const { container, unmount } = render(<Logo />);
    const eye = container.querySelector("g[transform]:has(> g[clip-path])")!;
    const rest = eye.getAttribute("transform");
    // The lowest draw is the most frequent answer: a startle.
    vi.mocked(Math.random).mockReturnValueOnce(0);
    fireEvent.click(container.querySelector("path")!);
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(eye.getAttribute("transform")).toMatch(/scale\(1\.[12]/);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(eye.getAttribute("transform")).toBe(rest);
    unmount();
  });
});
