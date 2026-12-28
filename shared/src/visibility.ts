import type { Visibility } from "./api";
import { phrase, type Phrase } from "./i18n";

/** Who sees my page. What each choice really does: `backend/app/services/access.py`. */
export const VISIBILITIES: Record<Visibility, { name: Phrase; about: Phrase }> = {
  public: { name: phrase("Everyone // who sees my page"), about: phrase("Anyone with an account sees your favourites, your open groups and the rankings you do not hide.") },
  friends: { name: phrase("Friends"), about: phrase("The others only see your name and picture. Your rankings still count in your groups.") },
  private: { name: phrase("Nobody"), about: phrase("Even your friends only see your name and picture. Your rankings still count in your groups.") },
};
