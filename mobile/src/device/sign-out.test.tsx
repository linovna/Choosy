import { api, session } from "@choosy/shared/api";
import { meQuery } from "@choosy/shared/queries";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { inApp } from "@/test/in-app";
import { noticeSwitches } from "@/device/own-notices";
import { queries } from "@/device/queries";
import { enter, signOut } from "@/device/sign-out";

jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));
afterEach(() => queries.clear());

test("a page that stays open shows whoever has just come, and no longer whoever was there", async () => {
  function Open() {
    const { data } = useQuery(meQuery);
    return <Text>{data?.username ?? "nobody"}</Text>;
  }
  session.set("guest");
  jest.spyOn(api, "me").mockImplementation(async () => ({ user_id: 1, username: session.get() }) as never);
  await inApp(
    <QueryClientProvider client={queries}>
      <Open />
    </QueryClientProvider>,
  );
  await screen.findByText("guest");
  await act(async () => enter("account"));
  expect(await screen.findByText("account")).toBeOnTheScreen();
});

test("a guest who signs in is still not reminded of their music when they said no, and nothing of it is left once they sign out", async () => {
  session.set("guest");
  noticeSwitches.set({ music: false });
  await act(async () => enter("account"));
  expect(noticeSwitches.get().music).toBe(false);
  await act(async () => signOut());
  expect(noticeSwitches.get().music).toBe(true);
});
