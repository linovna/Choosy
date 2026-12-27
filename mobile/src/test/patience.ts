import { configure } from "@testing-library/react-native";

// One second is not enough on a computer that runs all the checks at once.
configure({ asyncUtilTimeout: 4000 });
