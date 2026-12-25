import { SkiaViewNativeId } from "@shopify/react-native-skia/src/views/SkiaViewNativeId";

// Skia numbers its drawings from the same start each time the code is loaded again, and refuses the numbers of the drawings that
// just left: they would stay empty. Only while we build: the app of a user is never loaded again.
if (__DEV__) SkiaViewNativeId.current += Date.now() % 1_000_000_000;
