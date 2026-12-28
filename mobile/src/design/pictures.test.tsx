import { render, screen } from "@testing-library/react-native";
import { Cover } from "@/design/cover";

const sources = () => JSON.stringify(screen.toJSON());

test("a picture kept by the API is asked with the address of the site, and one of Deezer as it is", async () => {
  await render(<Cover url="/api/v1/covers/def" size={200} />);
  expect(sources()).toContain(`${process.env.EXPO_PUBLIC_SITE}/api/v1/covers/def`);
  await render(<Cover url="https://cdn-images.dzcdn.net/images/cover/x/500x500.jpg" size={200} />);
  expect(sources()).toContain('"https://cdn-images.dzcdn.net/images/cover/x/500x500.jpg"');
});
