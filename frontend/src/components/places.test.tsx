import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { KeepPlaces, useRowPlace } from "@/components/places";

afterEach(() => vi.unstubAllGlobals());

function List() {
  return <ul ref={useRowPlace("songs")} aria-label="Songs" />;
}

test("Back finds the page and its rows where they were, even when the page fills late", async () => {
  // How far down this page can go, for now.
  let height = 2000;
  let grow = () => {};
  vi.stubGlobal("scrollY", 0);
  vi.stubGlobal("scrollTo", (_: number, y: number) => vi.stubGlobal("scrollY", Math.min(y, height)));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        grow = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  const router = createMemoryRouter([
    {
      element: (
        <>
          <Outlet />
          <KeepPlaces />
        </>
      ),
      children: [
        { path: "/", element: <List /> },
        { path: "/song", element: <p>A song</p> },
      ],
    },
  ]);
  render(<RouterProvider router={router} />);
  const row = await screen.findByRole("list", { name: "Songs" });
  row.scrollLeft = 300;
  row.dispatchEvent(new Event("scroll"));
  window.scrollTo(0, 700);
  window.dispatchEvent(new Event("scroll"));
  // A search in the address: still the same page.
  await act(() => router.navigate("/?q=a", { replace: true, preventScrollReset: true }));

  await act(() => router.navigate("/song"));
  expect(window.scrollY).toBe(0);

  height = 100;
  await act(() => router.navigate(-1));
  expect((await screen.findByRole("list", { name: "Songs" })).scrollLeft).toBe(300);
  expect(window.scrollY).toBe(100);
  height = 2000;
  grow();
  expect(window.scrollY).toBe(700);
});
