import { useLocalSearchParams } from "expo-router";
import { Pager, type PageOf } from "@/pages/pager";
import { Home } from "@/pages/home";
import { Me } from "@/pages/me";
import { Music } from "@/pages/music";
import { People } from "@/pages/people";
import { Search } from "@/pages/search";

const PAGES: PageOf[] = [
  { name: "Home", icon: "home", Page: Home },
  { name: "Music", icon: "music", Page: Music },
  { name: "Search", icon: "search", Page: Search },
  { name: "People", icon: "people", Page: People },
  { name: "Me", icon: null, Page: Me },
];

export default function Pages() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  return <Pager key={page} pages={PAGES} first={page} />;
}
