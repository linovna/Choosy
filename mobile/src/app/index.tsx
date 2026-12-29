import { phrase } from "@choosy/shared/i18n";
import { useLocalSearchParams } from "expo-router";
import { memo } from "react";
import { Pager, type PageOf } from "@/pages/pager";
import { Home } from "@/pages/home";
import { Me } from "@/pages/me";
import { Music } from "@/pages/music";
import { People } from "@/pages/people";
import { Search } from "@/pages/search";

// Going from one to the next draws none of them again.
const PAGES: PageOf[] = [
  { id: "Home", title: phrase("Home"), icon: "home", waits: "answers", Page: memo(Home) },
  { id: "Music", title: phrase("Music"), icon: "music", Page: memo(Music) },
  { id: "Search", title: phrase("Search // a page"), icon: "search", Page: memo(Search) },
  { id: "People", title: phrase("People // a page"), icon: "people", waits: "people", Page: memo(People) },
  { id: "Me", title: phrase("Me"), icon: null, hasSkins: true, Page: memo(Me) },
];

export default function Pages() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  return <Pager key={page} pages={PAGES} first={page} />;
}
