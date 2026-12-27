import { ApiError } from "@choosy/shared/api";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Missing } from "@/design/missing";

const request = (error: Error | null, data?: unknown) => ({ data, error, isFetching: false, refetch: jest.fn() });

it("asks again only for what did not come", async () => {
  const [lost, there] = [request(new Error("Can't reach the server.")), request(null, {})];
  await render(<Missing of={[there, lost]} />);
  expect(screen.getByText("Can't reach the server.")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(lost.refetch).toHaveBeenCalled();
  expect(there.refetch).not.toHaveBeenCalled();
});

it("says what a refusal means here, and does not offer to be refused again", async () => {
  await render(<Missing of={[request(new ApiError("Not found", 404))]} message="Nobody shows a ranking of this album yet." />);
  expect(screen.getByText("Nobody shows a ranking of this album yet.")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("shows nothing while an answer is about to come", async () => {
  await render(<Missing of={[request(null)]} />);
  expect(screen.queryByLabelText("Loading")).toBeNull();
});
