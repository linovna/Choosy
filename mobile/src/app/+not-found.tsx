import { Redirect } from "expo-router";

/** An address that the app does not know, such as one of a newer version of the site. */
export default function NotFound() {
  return <Redirect href="/" />;
}
