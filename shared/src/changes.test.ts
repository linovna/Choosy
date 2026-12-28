import type { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api";
import { instant } from "./changes";
import { createQueryClient } from "./queries";

const KEPT = ["numbers"];

/** A list of numbers, to which the server adds what it is sent. Each answer waits to be given. */
function setUp(isSafeTwice = false) {
  const say = vi.fn();
  const client = createQueryClient(say);
  client.setQueryData(KEPT, [1]);
  const waiting: { number: number; accept: () => void; refuse: (status?: number) => void }[] = [];
  const server = [1];
  const after = vi.fn();
  const change = instant<number[], number>(client, {
    family: KEPT,
    read: (client) => client.getQueryData(KEPT),
    guess: (numbers, number) => [...numbers, number],
    send: (number) =>
      new Promise((resolve, reject) => {
        waiting.push({ number, accept: () => resolve([...(server.push(number), server)]), refuse: (status = 409) => reject(new ApiError("Refused", status)) });
      }),
    show: async (client: QueryClient, numbers) => void client.setQueryData(KEPT, numbers),
    kept: KEPT,
    after,
    isSafeTwice,
  });
  const send = (number: number) => void client.getMutationCache().build(client, change).execute(number).catch(() => undefined);
  const shown = () => client.getQueryData(KEPT);
  const settle = () => vi.waitFor(() => expect(client.isMutating()).toBe(0));
  return { client, say, waiting, after, send, shown, settle };
}

test("a change shows before the server answers", async () => {
  const { waiting, after, send, shown, settle, say } = setUp();
  send(2);
  await vi.waitFor(() => expect(waiting).toHaveLength(1));
  expect(shown()).toEqual([1, 2]);
  expect(after).not.toHaveBeenCalled();
  waiting[0]!.accept();
  await settle();
  expect(shown()).toEqual([1, 2]);
  expect(after).toHaveBeenCalledOnce();
  expect(say).not.toHaveBeenCalled();
});

test("what the server refuses is put back, said, and asked again", async () => {
  const { client, waiting, send, shown, settle, say } = setUp();
  send(2);
  await vi.waitFor(() => expect(waiting).toHaveLength(1));
  waiting[0]!.refuse();
  await settle();
  expect(shown()).toEqual([1]);
  expect(say).toHaveBeenCalledExactlyOnceWith("Not saved. Refused");
  expect(client.getQueryState(KEPT)?.isInvalidated).toBe(true);
});

test("quick changes are sent one after the other, and no answer takes back the next one", async () => {
  const { waiting, after, send, shown, settle } = setUp();
  send(2);
  send(3);
  await vi.waitFor(() => expect(shown()).toEqual([1, 2, 3]));
  await vi.waitFor(() => expect(waiting.map((w) => w.number)).toEqual([2]));
  waiting[0]!.accept();
  await vi.waitFor(() => expect(waiting).toHaveLength(2));
  expect(shown()).toEqual([1, 2, 3]);
  waiting[1]!.accept();
  await settle();
  expect(shown()).toEqual([1, 2, 3]);
  expect(after).toHaveBeenCalledOnce();
});

test("only the one that failed is put back", async () => {
  const { waiting, send, shown, settle } = setUp();
  send(2);
  send(3);
  await vi.waitFor(() => expect(waiting).toHaveLength(1));
  waiting[0]!.accept();
  await vi.waitFor(() => expect(waiting).toHaveLength(2));
  waiting[1]!.refuse();
  await settle();
  expect(shown()).toEqual([1, 2]);
});

test("a network that fails is tried again, a refusal is not", async () => {
  vi.useFakeTimers();
  const { waiting, send, say } = setUp(true);
  send(2);
  await vi.advanceTimersByTimeAsync(0);
  waiting[0]!.refuse(0);
  await vi.advanceTimersByTimeAsync(5000);
  expect(waiting).toHaveLength(2);
  expect(say).not.toHaveBeenCalled();
  waiting[1]!.refuse(403);
  await vi.advanceTimersByTimeAsync(5000);
  expect(waiting).toHaveLength(2);
  expect(say).toHaveBeenCalledOnce();
  vi.useRealTimers();
});
