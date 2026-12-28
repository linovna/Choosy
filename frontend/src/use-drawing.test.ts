import { act, renderHook } from "@testing-library/react";
import { useDrawing } from "@choosy/shared/use-drawing";

const lea = { user_id: 1, avatar_design: "waves.emerald.42" };

test("the code of a drawing brings it back after another choice", () => {
  const { result } = renderHook(() => useDrawing(lea));
  const { code } = result.current;
  expect(code).toBe("waves.emerald.42");
  act(() => result.current.draw({ motif: "arcs" }));
  expect(result.current.code).toBe("arcs.emerald.42");
  expect(result.current.isChanged).toBe(true);
  act(() => result.current.paste(` ${code.toUpperCase()} `));
  expect(result.current.code).toBe(code);
  expect(result.current.isChanged).toBe(false);
  expect(result.current.said).toEqual({ by: "paste", text: code, isDone: true });
});

test.each([["waves.gone.1", "No avatar has this code."], ["", "There is nothing to paste."], [null, "Pasting was refused."]])("pasting %j changes nothing, and says so", (text, said) => {
  const { result } = renderHook(() => useDrawing(lea));
  act(() => result.current.paste(text));
  expect(result.current.said).toEqual({ by: "paste", text: said, isDone: false });
  expect(result.current.code).toBe("waves.emerald.42");
});

test("the code copied shows for a moment, or until the drawing changes", () => {
  vi.useFakeTimers();
  const { result } = renderHook(() => useDrawing(lea));
  act(() => result.current.copied());
  expect(result.current.said?.text).toBe("waves.emerald.42");
  act(() => result.current.draw({ motif: "arcs" }));
  expect(result.current.said).toBeNull();
  act(() => result.current.copied());
  act(() => vi.advanceTimersByTime(3000));
  expect(result.current.said).toBeNull();
  vi.useRealTimers();
});
