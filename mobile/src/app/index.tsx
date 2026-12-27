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
  { name: "Home", icon: "home", waits: "answers", Page: memo(Home) },
  { name: "Music", icon: "music", Page: memo(Music) },
  { name: "Search", icon: "search", Page: memo(Search) },
  { name: "People", icon: "people", waits: "people", Page: memo(People) },
  { name: "Me", icon: null, Page: memo(Me) },
];

export default function Pages() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  return <Pager key={page} pages={PAGES} first={page} />;
}
