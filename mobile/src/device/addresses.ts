import { codeIn } from "@choosy/shared/profile-path";

/** The addresses of the site, from the most precise, and the screen that shows the same thing. */
const SCREENS: [RegExp, (part: string) => string][] = [
  [/^\/i\/([\w-]+)\/everyone$/, (token) => `/answers/${token}`],
  [/^\/i\/([\w-]+)(?:\/open)?$/, (token) => `/i/${token}`],
  [/^\/u\/([^/]+)\/collection$/, (person) => `/person/${codeIn(person)}/skins`],
  [/^\/u\/([^/]+)(?:\/\w+)?$/, (person) => `/person/${codeIn(person)}`],
  [/^\/albums\/(\d+)(?:\/[\w-]+)*$/, (id) => `/album/${id}`],
  [/^\/albums$/, () => "/?page=Search"],
  [/^\/playlists\/(\d+)\/duel$/, (id) => `/duel/${id}`],
  [/^\/groups\/([\w-]+)(?:\/\w+)?$/, (code) => `/group/${code}`],
  [/^\/friends\/groups$/, () => "/groups"],
  [/^\/playlists\/(\d+)(?:\/[\w-]+)*$/, (id) => `/ranking/${id}`],
  [/^\/music$/, () => "/?page=Music"],
  [/^\/import$/, () => "/deezer"],
  [/^\/friends$/, () => "/?page=People"],
  [/^\/friends\/add$/, () => "/find"],
  [/^\/friends\/map$/, () => "/map"],
  [/^\/collection\/records$/, () => "/records"],
  [/^\/collection\/eyes$/, () => "/skins?kind=eyes"],
  [/^\/collection(?:\/\w+)?$/, () => "/skins"],
  [/^\/how-it-works(?:\/\w+)?$/, () => "/how-it-works"],
  [/^\/admin(?:\/(?:featured|visits|music|growth|system))?$/, () => "/admin"],
  [/^\/admin\/(reports|feedback)$/, (tab) => `/admin/${tab}`],
  // Only in the app: its own reminder.
  [/^\/daily$/, () => "/daily"],
  // What the share menu of another app gave: `expo-sharing` opens this one with it.
  [/^\/expo-sharing$/, () => "/shared"],
];

/** The screen that an address leads to, whether it comes from the site or from the app itself. */
export function screenAt(address: string): string {
  // "https://site/i/x" has a host to forget, "choosy://i/x" has none, and Expo Go puts its own before "/--/".
  const path = `/${address.replace(/^(https?:\/\/[^/]*|exps?:\/\/[^/]*(\/--)?|[a-z]+:\/\/)/i, "").replace(/^\/+/, "")}`;
  const bare = path.replace(/[?#].*$/, "").replace(/(.)\/$/, "$1");
  // Someone who answered: straight to what we have in common.
  const [, token, person] = /^\/i\/([\w-]+)\/everyone\?person=(\d+)$/.exec(path) ?? [];
  if (token) return `/reveal/${token}?person=${person}`;
  const [, code, kind, music] = /^\/groups\/([\w-]+)\/(album|playlist)\/(\d+)(?:\/\w+)?$/.exec(bare) ?? [];
  if (code) return `/group/${code}/${kind}/${music}`;
  // My ranking, next to that of a friend.
  const [, ranking, friend] = /^\/playlists\/(\d+)\?with=(\d+)$/.exec(path) ?? [];
  if (ranking) return `/ranking/${ranking}?with=${friend}`;
  for (const [form, screen] of SCREENS) {
    const found = form.exec(bare);
    if (found) return screen(found[1] ?? "");
  }
  return path;
}
