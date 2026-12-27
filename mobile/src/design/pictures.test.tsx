import { render, screen } from "@testing-library/react-native";
import { Cover } from "@/design/cover";
import { Face } from "@/design/face";

const sources = () => JSON.stringify(screen.toJSON());

test("a picture kept by the API is asked with the address of the site, and one of Deezer as it is", async () => {
  await render(<Face person={{ user_id: 1, avatar_url: "/api/v1/photos/abc", avatar_design: null }} size={40} />);
  expect(sources()).toContain(`${process.env.EXPO_PUBLIC_SITE}/api/v1/photos/abc`);
  await render(<Cover url="/api/v1/photos/def" size={200} />);
  expect(sources()).toContain(`${process.env.EXPO_PUBLIC_SITE}/api/v1/photos/def`);
  await render(<Cover url="https://cdn-images.dzcdn.net/images/cover/x/500x500.jpg" size={200} />);
  expect(sources()).toContain('"https://cdn-images.dzcdn.net/images/cover/x/500x500.jpg"');
});
