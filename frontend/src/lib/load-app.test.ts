import { afterEach, expect, it, vi } from "vitest";
import { orReload } from "@/lib/load-app";

afterEach(() => sessionStorage.clear());

const gone = () => Promise.reject(new Error("404"));

it("reloads an old tab once per version", async () => {
  const reload = vi.fn();
  void orReload(gone(), "v1", reload);
  await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  await expect(orReload(gone(), "v1", reload)).rejects.toThrow("404");
  void orReload(gone(), "v2", reload);
  await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
});

it("does not reload without a network", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const reload = vi.fn();
  await expect(orReload(gone(), "v1", reload)).rejects.toThrow("404");
  expect(reload).not.toHaveBeenCalled();
});
