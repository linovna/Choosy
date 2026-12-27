import type { AppleProof } from "@choosy/shared/api";
import { AppleAuthenticationScope, isAvailableAsync, signInAsync } from "expo-apple-authentication";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";
import { useEffect, useState } from "react";

/** Whether this phone can sign in with Apple. */
export function useHasApple() {
  const [hasApple, setHasApple] = useState(false);
  useEffect(() => {
    void isAvailableAsync().then(setHasApple, () => undefined);
  }, []);
  return hasApple;
}

export interface FromApple {
  proof: AppleProof;
  /** Only the first time, and if they agree. */
  name: string | null;
}

/** The sheet of Apple: the face or the finger of the owner of the phone. Null when they close it. */
export async function askApple(): Promise<FromApple | null> {
  // The server checks that the answer is the one to this question: one that was seen elsewhere opens nothing.
  const nonce = randomUUID();
  try {
    const { identityToken, authorizationCode, fullName } = await signInAsync({
      requestedScopes: [AppleAuthenticationScope.EMAIL, AppleAuthenticationScope.FULL_NAME],
      nonce: await digestStringAsync(CryptoDigestAlgorithm.SHA256, nonce),
    });
    if (!identityToken) throw new Error("No token");
    return { proof: { identity_token: identityToken, nonce, code: authorizationCode ?? undefined }, name: fullName?.givenName?.trim() || null };
  } catch (error) {
    if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED") return null;
    throw new Error("Apple did not answer. Try again in a moment.", { cause: error });
  }
}
