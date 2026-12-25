import { Image } from "expo-image";
import { recordAddress, type RecordOf } from "@/records/picture";

/** A record at rest, small, as in a list. What is next to it says its name. */
export function Record({ size, ...of }: RecordOf & { size: number }) {
  return <Image source={recordAddress(of, size)} style={{ width: size, height: size }} accessible={false} />;
}
