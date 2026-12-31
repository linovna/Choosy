import { api, ApiError } from "./api";
import { phrase, t } from "./i18n";

export type Credentials = { email: string; password: string };

const MIN_PASSWORD = 8;
/** In bytes, like the server: an accent takes two. */
const MAX_PASSWORD = 72;
export const passwordHint = () => t("{n} characters or more", { n: MIN_PASSWORD });

const bytesOf = (text: string) => encodeURIComponent(text).replace(/%../g, "x").length;

/** Why this password cannot be taken, or null. */
export const passwordProblem = (password: string) =>
  password.length < MIN_PASSWORD ? t("Use {n} characters or more.", { n: MIN_PASSWORD }) : bytesOf(password) > MAX_PASSWORD ? t("This password is too long.") : null;

export const isStatus = (error: Error | null, status: number) => error instanceof ApiError && error.status === status;

/** What the server refuses about an address. */
export function emailError(error: Error | null): string | null {
  if (isStatus(error, 409)) return t("This email already has an account.");
  if (isStatus(error, 422)) return t("Check this address. It should look like name@example.com.");
  return null;
}

/** Said to a guest who signs in, then only if it failed. */
/** An address that Apple made to hide the real one: it says nothing to whoever reads it. */
export const isHiddenByApple = (email: string) => email.endsWith("@privaterelay.appleid.com"); // not shown
export const HIDDEN_BY_APPLE = phrase("Address hidden by Apple");

/** To a guest of the mobile app: `PHONE_GUEST_TTL`, in `backend/app/services/auth_service.py`. */
export const GUEST_KEPT = phrase("Without an account, it is all erased after two months without opening the app.");

export const COMES_ALONG = phrase("What you ranked here comes with you.");
export const LEFT_BEHIND = phrase("You are signed in, but what you ranked before could not be added");

/** Creates an account, or makes one of what a guest did. Gives its token. */
export const createAccount = async ({ email, password }: Credentials, isGuest: boolean) =>
  (await (isGuest ? api.convertGuest : api.register)({ email: email.trim(), password })).access_token;
