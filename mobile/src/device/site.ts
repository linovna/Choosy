import Constants from "expo-constants";

/** Where the API is. In development, the program that sends this app to the phone, which passes the requests on: metro.config.js. */
function address(): string {
  const given = process.env.EXPO_PUBLIC_SITE;
  if (given) return given;
  const { hostUri } = Constants.expoConfig ?? {};
  if (__DEV__ && hostUri) return `http://${hostUri}`;
  throw new Error("EXPO_PUBLIC_SITE is needed to build the app: the address of the site.");
}

export const SITE = address();

/** The whole address of a picture: the API gives those it keeps without the site, which a browser adds and an app does not. */
export const pictureAt = (url: string) => (url.startsWith("/") ? SITE + url : url);
