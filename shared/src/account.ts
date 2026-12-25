import { api, ApiError } from "./api";

export type Credentials = { email: string; password: string };

const MIN_PASSWORD = 8;
/** In bytes, like the server: an accent takes two. */
const MAX_PASSWORD = 72;
export const PASSWORD_HINT = `${MIN_PASSWORD} characters or more`;

const bytesOf = (text: string) => encodeURIComponent(text).replace(/%../g, "x").length;

/** Why this password cannot be taken, or null. */
export const passwordProblem = (password: string) =>
  password.length < MIN_PASSWORD ? `Use ${MIN_PASSWORD} characters or more.` : bytesOf(password) > MAX_PASSWORD ? "This password is too long." : null;

export const isStatus = (error: Error | null, status: number) => error instanceof ApiError && error.status === status;

/** What the server refuses about an address. */
export function emailError(error: Error | null): string | null {
  if (isStatus(error, 409)) return "This email already has an account.";
  if (isStatus(error, 422)) return "Check this address. It should look like name@example.com.";
  return null;
}

/** Said to a guest who signs in, then only if it failed. */
export const COMES_ALONG = "What you ranked here comes with you.";
export const LEFT_BEHIND = "You are signed in, but what you ranked before could not be added";

/** Creates an account, or makes one of what a guest did. Gives its token. */
export const createAccount = async ({ email, password }: Credentials, isGuest: boolean) =>
  (await (isGuest ? api.convertGuest : api.register)({ email: email.trim(), password })).access_token;
