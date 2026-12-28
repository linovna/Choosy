import { api, ApiError, session } from "@choosy/shared/api";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { signInAsync } from "expo-apple-authentication";
import { Platform } from "react-native";
import { inApp } from "@/test/in-app";
import Account from "@/app/account";
import DeleteAccount from "@/app/settings/delete";
import Password from "@/app/settings/password";
import SignIn from "@/app/sign-in";
import { queries } from "@/device/queries";

jest.mock("@/mascot/eyes", () => ({ Eyes: () => null }));
jest.mock("@/device/player", () => ({ player: { stop: jest.fn() } }));
const mockRouter = { canGoBack: () => true, back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));

const given = { identityToken: "from apple", authorizationCode: "code", fullName: { givenName: "Maximiliana Alexandrovna" } };
const proof = { identity_token: "from apple", nonce: "a question", code: "code" };
const ask = signInAsync as jest.Mock;
const press = (name: string) => userEvent.press(screen.getByRole("button", { name }));
const viaApple = async () => userEvent.press(await screen.findByRole("button", { name: "Continue with Apple" }));

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  mockParams = {};
  ask.mockReset().mockResolvedValue(given);
  session.set("guest");
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, is_guest: true } as never);
  jest.spyOn(api, "playlists").mockResolvedValue([]);
  jest.spyOn(api, "demoStatus").mockResolvedValue({ enabled: false });
});
afterEach(() => queries.clear());

test("Apple opens the account that one has, and the link that brought here", async () => {
  mockParams = { invite: "link" };
  const enter = jest.spyOn(api, "signInWithApple").mockResolvedValue({ access_token: "account", is_new: false });
  await inApp(<SignIn />);
  await viaApple();
  await waitFor(() => expect(session.get()).toBe("account"));
  expect(enter).toHaveBeenCalledWith({ ...proof, password: undefined });
  // Apple gets the hash, the server the word.
  expect(ask.mock.calls[0]![0]).toMatchObject({ nonce: "hash of a question" });
  expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/i/[token]", params: { token: "link" } });
});

test("a new account only needs a name, and Apple proposes it", async () => {
  jest.spyOn(api, "signInWithApple").mockResolvedValue({ access_token: "account", is_new: true });
  const choose = jest.spyOn(api, "chooseName").mockResolvedValue({ user_id: 1 } as never);
  await inApp(<Account />);
  await viaApple();
  expect((await screen.findByLabelText("Your name")).props.value).toBe("Maximiliana Alexandr");
  await press("Done");
  await waitFor(() => expect(choose).toHaveBeenCalledWith("Maximiliana Alexandr", "account"));
});

test("whoever came to sign in, and has no account yet, goes on to the name", async () => {
  jest.spyOn(api, "signInWithApple").mockResolvedValue({ access_token: "account", is_new: true });
  await inApp(<SignIn />);
  await viaApple();
  expect((await screen.findByLabelText("Your name")).props.value).toBe("Maximiliana Alexandr");
  expect(session.get()).toBe("account");
});

test("an address that has an account asks for its password, without asking Apple twice", async () => {
  const enter = jest
    .spyOn(api, "signInWithApple")
    .mockRejectedValueOnce(new ApiError("lea@example.com already has an account", 409))
    .mockRejectedValueOnce(new ApiError("Wrong password", 403))
    .mockResolvedValueOnce({ access_token: "account", is_new: false });
  await inApp(<SignIn />);
  await viaApple();
  expect(await screen.findByText(/lea@example.com already has an account. Type its password once/)).toBeOnTheScreen();
  await userEvent.type(screen.getByLabelText("Your password"), "wrong");
  await press("Sign in");
  expect(await screen.findByText("Wrong password")).toBeOnTheScreen();
  await userEvent.type(screen.getByLabelText("Your password"), " or right");
  await press("Sign in");
  await waitFor(() => expect(session.get()).toBe("account"));
  expect(enter).toHaveBeenLastCalledWith({ ...proof, password: "wrong or right" });
  expect(ask).toHaveBeenCalledTimes(1);
});

test("closing the sheet of Apple changes nothing, and a failure leaves the email", async () => {
  const enter = jest.spyOn(api, "signInWithApple");
  await inApp(<SignIn />);
  ask.mockRejectedValueOnce(Object.assign(new Error(), { code: "ERR_REQUEST_CANCELED" }));
  await viaApple();
  expect(screen.queryByText(/Apple did not answer/)).toBeNull();
  ask.mockRejectedValueOnce(Object.assign(new Error(), { code: "ERR_REQUEST_UNKNOWN" }));
  await viaApple();
  expect(await screen.findByText(/Apple did not answer/)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Continue with email" })).toBeOnTheScreen();
  expect(enter).not.toHaveBeenCalled();
  expect(session.get()).toBe("guest");
});

test("without Apple on the phone, only the email is offered", async () => {
  jest.replaceProperty(Platform, "OS", "android");
  await inApp(<Account />);
  await act(async () => undefined);
  expect(screen.queryByRole("button", { name: "Continue with Apple" })).toBeNull();
  await press("Continue with email");
  expect(screen.getByLabelText("Your email")).toBeOnTheScreen();
});

test("without a password, Apple confirms the one that is chosen and the end of the account", async () => {
  jest.spyOn(api, "me").mockResolvedValue({ user_id: 1, is_guest: false, has_password: false } as never);
  const change = jest.spyOn(api, "changePassword").mockResolvedValue({ access_token: "newer" });
  const { unmount } = await inApp(<Password />);
  await userEvent.type(await screen.findByLabelText("New password"), "long enough");
  expect(screen.queryByLabelText("Current password")).toBeNull();
  await press("Save");
  await waitFor(() => expect(session.get()).toBe("newer"));
  expect(change).toHaveBeenCalledWith({ apple: proof, new_password: "long enough" });
  await unmount();

  const remove = jest.spyOn(api, "deleteAccount").mockResolvedValue(null);
  await inApp(<DeleteAccount />);
  await screen.findByText("Apple asks you to confirm that it is you.");
  ask.mockRejectedValueOnce(Object.assign(new Error(), { code: "ERR_REQUEST_CANCELED" }));
  await press("Delete for good");
  expect(remove).not.toHaveBeenCalled();
  await press("Delete for good");
  await waitFor(() => expect(session.get()).toBeNull());
  expect(remove).toHaveBeenCalledWith({ apple: proof });
});
