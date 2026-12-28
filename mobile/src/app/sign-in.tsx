import { useLocalSearchParams } from "expo-router";
import { Enter } from "@/account/enter";

export default function SignIn() {
  return <Enter isNew={false} {...useLocalSearchParams<{ invite?: string; group?: string }>()} />;
}
