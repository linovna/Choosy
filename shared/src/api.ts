/** Typed client for the REST API, for every app. Types mirror backend/app/schemas. */

import { ownDay } from "./daily";
import { device } from "./device";
import { language, t, type Language } from "./i18n";

/** Usernames on other networks. */
export interface Socials {
  instagram: string | null;
  tiktok: string | null;
  snapchat: string | null;
}

/** Characters in the name of a person, as in backend/app/schemas/text.py. */
export const MAX_NAME_LENGTH = 20;
export const MAX_GROUP_NAME_LENGTH = 40;

export interface User extends Socials {
  user_id: number;
  /** What the address of their profile ends with: profile-path.ts. */
  code: string;
  /** Others may have the same. */
  username: string;
  email: string;
  /** What draws their avatar: pixel-avatar.ts. */
  avatar_design: string | null;
  /** What their records look like: trophies/skins.ts. Null: the classic one. `ONE_OF_EACH`: each has the `mixed_skin` of its ranking. */
  record_skin: string | null;
  /** What the eyes of the app look like: lib/eyes. Null: the classic ones. */
  eyes_skin: string | null;
  is_guest: boolean;
  /** False for an account that only opens with Apple. */
  has_password?: boolean;
  /** One of those who run Choosy, who sees the admin pages. */
  is_admin: boolean;
  /** Whether friends of friends are told about this person. */
  is_suggested: boolean;
  /** Who sees the profile, with the playlists and albums that are not hidden. */
  visibility: Visibility;
  /** Everyone sees the profile until then, whatever `visibility` says: visibility.ts. */
  open_until?: string | null;
  /** Nobody chose this name: it was drawn by lot with the account. */
  has_drawn_name?: boolean;
  /** On Deezer: where they choose what to import. Nobody else sees it. */
  deezer_profile_id: number | null;
}

/** What other people see of an account. */
export type Person = Pick<User, "user_id" | "code" | "username" | "avatar_design" | "record_skin"> & { /** Without a profile to open. */ is_guest?: boolean };

/** What is wrong with someone. */
export type ReportReason = "content" | "impersonation" | "harassment" | "spam" | "other";

/** What people write to those who run Choosy. */
export type FeedbackKind = "idea" | "problem";
export const MAX_FEEDBACK = 2000;

export interface Feedback {
  feedback_id: number;
  kind: FeedbackKind;
  words: string;
  /** Its version and the model of the phone. Null from the site. */
  app: string | null;
  /** Null for a guest, who has no name. */
  author: Person | null;
  created_at: string;
}

/** What I no longer want to be suggested. */
export interface PutAway {
  kind: "album" | "playlist" | "person";
  /** On Deezer for a music, ours for a person. */
  target_id: number;
  /** The friend I no longer want to ask to rank it. 0: it was offered to me. */
  friend_id: number;
}

/** Up to today. */
export type AdminDays = 7 | 30 | 90;

/** Over the period, then over the same number of days just before. Null: nobody to measure it on. */
export interface AdminFigure {
  now: number | null;
  before: number | null;
}

/** The figures that have a past: how many guests there are now, for instance, is not kept. */
export type AdminFigureName =
  | "active" | "accounts" | "duels" | "came_back"
  | "guests" | "guests_playing" | "guests_joining" | "direct_accounts" | "links_sent" | "links_opened" | "links_answered" | "links_joining" | "friendships"
  | "nb_albums" | "nb_playlists" | "nb_finished"
  | "visits" | "by_app" | "by_site"
  | "all_duels";

/** Null: nobody to measure it on. */
export interface AdminDayFigure {
  day: string;
  value: number | null;
}

export interface AdminOverview {
  active: AdminFigure;
  accounts: AdminFigure;
  duels: AdminFigure;
  /** Share of the new accounts that came again within a week. */
  came_back: AdminFigure;
  nb_accounts: number;
  days: { day: string; active: number; accounts: number; duels: number }[];
}

/** The accounts of a week, and how many came again one week later, two weeks later… */
export interface AdminCohort {
  week: string;
  people: number;
  active: number[];
}

export interface AdminGrowth {
  guests: number;
  guests_playing: number;
  guests_joining: number;
  direct_accounts: number;
  links_sent: number;
  links_opened: number;
  links_answered: number;
  links_joining: number;
  friendships: number;
  cohorts: AdminCohort[];
}

export interface AdminMusic {
  nb_albums: AdminFigure;
  nb_playlists: AdminFigure;
  nb_finished: AdminFigure;
  top: { album_id: number; title: string; artist: string; cover_url: string | null; nb_new: number; nb_people: number }[];
}

/** How many times people went from here to Deezer to listen. */
export interface AdminDeezer {
  all: AdminFigure;
  days: ({ day: string } & Record<DeezerKind, number>)[];
}

export type DeezerKind = "album" | "playlist" | "track";

export interface AdminVisitShare {
  name: string;
  visitors: number;
}

export interface AdminVisits {
  /** False without a token to ask Vercel. */
  is_connected: boolean;
  days: { day: string; visitors: number; pageviews: number }[];
  sources: AdminVisitShare[];
  countries: AdminVisitShare[];
  devices: AdminVisitShare[];
  pages: AdminVisitShare[];
}

/** An empty name: not known. */
export interface AdminPeopleShare {
  name: string;
  people: number;
}

/** Everyone who opened the app or the site counts once a day. */
export interface AdminOrigins {
  people: AdminFigure;
  by_app: number;
  by_site: number;
  /** By their code of two letters. */
  countries: AdminPeopleShare[];
  devices: (AdminPeopleShare & { models: AdminPeopleShare[] })[];
}

export interface AdminSystem {
  version: string;
  commit: string | null;
  database_mb: number | null;
  database_limit_mb: number;
  tables: { name: string; megabytes: number }[];
  tastes_learned_at: string | null;
  tastes_people: number;
  nb_duels: number;
  nb_guests: number;
}

export interface ReportedPerson {
  person: Person;
  is_active: boolean;
  /** The latest first. */
  reports: { reporter: Person; reason: ReportReason; details: string | null; created_at: string }[];
}

export interface Friends {
  friends: Person[];
  /** Waiting for my answer. */
  received: Person[];
  /** Waiting for theirs. */
  sent: Person[];
}

/** An album or a playlist that friends ranked lately. */
export interface FriendActivity extends Pick<Playlist, "kind" | "deezer_id" | "title" | "artist" | "picture_med" | "picture_big"> {
  /** The ranking of the first of them, which I may open. */
  playlist_id: number;
  /** A few of them, the latest first. */
  friends: Person[];
  nb_friends: number;
  /** With the first of them, 0 to 1, on this music alone. Null when I do not rank it, or not enough. */
  compatibility: number | null;
}

/** A friend who ranks the same album or playlist, on their side. */
/** An album or a playlist, as a group names it. */
export interface GroupMusic {
  kind: Playlist["kind"];
  deezer_id: number;
  title: string;
  artist: string | null;
  picture_med: string | null;
  picture_big: string | null;
}

/** People, friends or not, whose rankings of the same music make one. */
export interface GroupCard {
  /** The end of its address, which is also the link that invites. */
  code: string;
  name: string;
  /** Anyone finds it and joins. Otherwise the link is needed. */
  is_open: boolean;
  /** A few of those I may see. */
  people: Person[];
  nb_people: number;
}

/** One of mine. */
export interface GroupMine extends GroupCard {
  /** Of a few of the most shared rankings. */
  covers: string[];
  /** What was proposed, and that I did not rank: the latest first. */
  to_rank: GroupMusic[];
}

export interface GroupPreview extends GroupCard {
  /** The latest one proposed: what a guest starts with. */
  music: GroupMusic | null;
  is_full: boolean;
}

/** What at least two members rank. */
export interface GroupRanked extends GroupMusic {
  nb_people: number;
  /** I am one of them. */
  is_ranked: boolean;
}

/** To rank together: it leaves once I ranked it, and someone else too. */
export interface GroupProposed extends GroupMusic {
  /** Null when I may not know. */
  by: Person | null;
  nb_people: number;
  is_ranked: boolean;
  /** Mine, or any for a manager. */
  can_remove: boolean;
}

/** A group that waits for my answer. */
export interface GroupInvited {
  sender: Person;
  group: GroupCard;
}

/** A guest has no profile, and is called "Guest". */
export type Member = Person & { is_manager: boolean; is_guest: boolean };

export interface GroupPage extends GroupCard {
  is_full: boolean;
  /** Null for someone who only looks. */
  role: "manager" | "member" | null;
  /** The oldest first. Those with a closed profile are shown to members only. */
  members: Member[];
  /** The latest first. Empty for someone who only looks. */
  proposed: GroupProposed[];
  /** Those I invited and who are not in it yet; for a manager, whom anyone did. */
  waiting: (Person & { is_declined: boolean })[];
  /** What at least two of them rank, the most shared first. */
  rankings: GroupRanked[];
}

/** The first songs of one of its rankings. */
export interface GroupPodium extends Pick<GroupMusic, "kind" | "deezer_id"> {
  /** Three at most, the best first. */
  tracks: Track[];
  /** A few of those whose duels count. */
  people: Person[];
}

export interface GroupRanking extends TogetherRanking {
  people: (Person & { is_guest: boolean })[];
  /** All those whose duels count, even those I may not see. */
  nb_people: number;
}

export interface FriendRanking extends Person {
  /** Their ranking, which I may open. */
  playlist_id: number;
  nb_comparisons: number;
  placement_progress: number;
  /** On this music alone, 0 to 1. Null when one of us ranked too little of it. */
  compatibility: number | null;
}

export interface Suggestion extends Person {
  nb_mutual_friends: number;
}

/** What my friends are sorted by, apart from their name, and what is worth saying of each. */
export interface FriendTaste {
  user_id: number;
  /** As on their profile, 0 to 1. Null without enough music in common. */
  compatibility: number | null;
  friends_since: string;
  /** Albums and playlists that we both ranked alone. */
  nb_in_common: number;
  /** Of the rankings that I may see. */
  records: Record<RecordName, number>;
  /** The title of what earned their best record. */
  best_record: string | null;
  /** The title of the song that we both love for sure. */
  both_love: string | null;
  /** The title of the music on which we disagree the most, if we do. */
  divides: string | null;
}

/** A stranger who ranks like me. */
export interface SimilarPerson extends Person {
  /** As on their profile, 0 to 1. Null without enough music in common: their taste is close anyway. */
  compatibility: number | null;
}

/** Where I am among everyone. Between -1 and 1, and the axes mean nothing. */
export interface TastePlace {
  x: number;
  y: number;
  /** Part of the people whose taste is more common. */
  rarity: number;
  is_sure: boolean;
}

export interface FriendOnMap extends Person {
  x: number;
  y: number;
  /** As mine, without what they hide. */
  rarity: number;
}

/** Empty below `people_needed` people. Who each dot is comes apart: `TasteDots`. */
export interface TasteMap {
  nb_people: number;
  people_needed: number;
  /** Changes when the map is drawn again: the dots of another do not fit it. */
  version: number;
  /** Cell, people, cell, people… of the grid of `taste-terrain.ts`, without the empty ones. */
  crowd: number[];
  /** Of dots, each with more people than all those before. */
  levels: number;
  /** Artists, where those who rank them are. */
  landmarks: { name: string; x: number; y: number }[];
  friends: FriendOnMap[];
  me: TastePlace | null;
}

/** One square of the map, among 2^level on each side, from the lowest x and y. */
export interface TasteSquare {
  level: number;
  column: number;
  row: number;
}

export interface TasteDots {
  /** x, y, x, y… in ten-thousandths. */
  dots: number[];
  /** Of each dot, in the same order. Null for those who may not be named. */
  people: (Pick<Person, "code" | "username"> | null)[];
}

export type Visibility = "private" | "friends" | "public";

export interface ProfilePlaylist
  extends Pick<
    Playlist,
    | "playlist_id"
    | "kind"
    | "deezer_id"
    | "title"
    | "artist"
    | "creator"
    | "picture_med"
    | "picture_big"
    | "is_hidden"
    | "record_skin"
    | "mixed_skin"
    | "nb_tracks"
    | "nb_comparisons"
    | "placement_progress"
    | "nb_rounds"
    | "record_progress"
  > {
  created_at: string;
  /** Empty until it is reliable, and for an album. */
  podium: Pick<Track, "track_id" | "title" | "cover_url">[];
}

/** What two people think of a track that both ranked. */
export interface ComparedTrack {
  track: Track;
  /** Distance from the mean of my ranking, in standard deviations: 0 is ordinary, 1 is loved. */
  my_love: number;
  their_love: number;
  /** Among the `nb_compared` tracks of this ranking that both ranked. */
  my_place: number;
  their_place: number;
  nb_compared: number;
}

/** Between me and someone else, on the playlists and albums we each ranked alone. */
export interface Compatibility {
  /** Chance that we prefer the same of two tracks, 0 to 1; 0.5 without any link. */
  score: number;
  /** False while there is too little in common: the score can still move a lot. */
  is_sure: boolean;
  nb_tracks: number;
  both_love: ComparedTrack[];
  disagreements: ComparedTrack[];
}

/** Everything behind it. The lists hold ids of tracks, the surest first. */
export interface Comparison {
  score: number;
  is_sure: boolean;
  tracks: ComparedTrack[];
  both_love: number[];
  only_i_love: number[];
  only_they_love: number[];
  neither_loves: number[];
  /** The two lists of what only one loves, the furthest apart first. */
  disagreements: number[];
  /** The closest tastes first. */
  rankings: {
    kind: "album" | "playlist";
    title: string;
    artist: string | null;
    picture_med: string | null;
    my_playlist_id: number;
    their_playlist_id: number;
    score: number;
    nb_compared: number;
    my_first: Track;
    their_first: Track;
  }[];
}

/** What a link to compare shows before any duel. */
export interface Invite extends Pick<Playlist, "kind" | "title" | "artist" | "picture_med" | "picture_big" | "nb_tracks"> {
  sender: Person;
  /** The sender offers their friendship along. */
  befriends: boolean;
}

export interface InviteComparison {
  is_sender: boolean;
  /** I agreed to be compared: before that, nobody is told anything. */
  has_joined: boolean;
  /** A guest says who they are before seeing the result. */
  needs_name: boolean;
  /** Whom I am compared with. */
  person: Person;
  relation: Profile["relation"];
  /** My ranking of the same music, if there is one. */
  playlist_id: number | null;
  /** Who has to play more before we compare. */
  waiting_for: "me" | "sender" | null;
  compatibility: Compatibility | null;
  /** A guest has both tops and one disagreement: the rest needs an account. */
  is_brief: boolean;
  /** Who ranked it by the links of the sender, them included; thirty at most. */
  nb_people: number;
  my_top: Pick<Track, "track_id" | "title" | "cover_url">[];
  their_top: Pick<Track, "track_id" | "title" | "cover_url">[];
}

type TopTrack = InviteComparison["my_top"][number];

/** Everyone who answered, seen from me. */
export interface InviteGroup {
  /** The link to pass on, without the friendship of the sender. */
  token: string;
  /** The others, the closest to me first. */
  people: (Person & { is_sender: boolean; compatibility: number })[];
  /** From three people, like the next two. */
  closest: { people: Person[]; compatibility: number } | null;
  favourite: TopTrack | null;
  divides: TopTrack | null;
}

/** Answers to one of my links that I have not seen yet. */
export interface InviteNews extends Pick<Playlist, "kind" | "title" | "picture_med"> {
  token: string;
  /** My ranking, which they answered. */
  playlist_id: number;
  people: Person[];
}

/** A friend asks me to rank an album: the token is that of their link, which answers. */
export interface AskReceived extends Pick<Playlist, "kind" | "title" | "artist" | "picture_med" | "deezer_id"> {
  token: string;
  sender: Person;
  /** My ranking of this music, if there is one. */
  playlist_id: number | null;
  /** I have played enough duels on it: only my agreement is missing. */
  is_ready: boolean;
}

export interface InviteAsks {
  /** The latest first. */
  received: AskReceived[];
  /** The friends I asked, each for one of my rankings. */
  sent: { user_id: number; playlist_id: number }[];
}

/** A profile I may not see. */
export interface HiddenProfile extends Pick<Profile, "user" | "relation"> {
  hidden: true;
}

/** A look for the records or for the eyes of the app, to collect. */
export interface Skin {
  name: string;
  /** What earns it; null for the one everybody has. */
  how: string | null;
  is_earned: boolean;
  /** Earned since the collection was last opened. */
  is_new: boolean;
}

/** What a ranking earns as it gets more precise: see ranking.ts. */
export type RecordName = "gold" | "platinum" | "diamond";

export interface Profile {
  hidden: false;
  user: Person;
  relation: "self" | "friends" | "received" | "sent" | "none";
  socials: Socials;
  member_since: string;
  nb_friends: number;
  nb_comparisons: number;
  nb_albums: number;
  nb_playlists: number;
  /** How many of their rankings have each record. */
  records: Record<RecordName, number>;
  /** The skins they earned, of the records and of the eyes, oldest first; the classic ones go without saying. */
  skins: string[];
  mutual_friends: Person[];
  /** The most ranked ones; the others are in profilePlaylists. */
  albums: ProfilePlaylist[];
  playlists: ProfilePlaylist[];
  /** Best first. */
  favourites: Track[];
  /** By their final; otherwise guessed from their rankings. */
  favourites_are_chosen: boolean;
  /** Those they are in, without the ones that only a link opens. */
  groups: GroupCard[];
  /** Null on my own profile, and without enough in common. */
  compatibility: Compatibility | null;
}

/** Someone's ranking of an album or of a playlist: both work the same way. */
export interface Playlist {
  playlist_id: number;
  kind: "playlist" | "album";
  /** Id on Deezer of the album or of the playlist, according to the kind. */
  deezer_id: number;
  title: string;
  /** Of an album only, like its date. */
  artist: string | null;
  /** Who made it on Deezer; of a playlist only. */
  creator: string | null;
  release_date: string | null;
  description: string | null;
  nb_tracks: number;
  duration_sec: number;
  picture_med: string | null;
  picture_big: string | null;
  /** Its cover on Deezer, even when the owner chose another. */
  own_picture_big: string | null;
  owner: Person;
  /** What I am in it; a viewer only looks. */
  role: "owner" | "viewer";
  /** Left out of its owner's profile. */
  is_hidden: boolean;
  /** I no longer want it suggested, in the mix or in the final. */
  is_archived: boolean;
  /** Of its record, chosen by its owner, for everyone; null: the one its owner wears. */
  record_skin: string | null;
  /** Of its record, when its owner wears `ONE_OF_EACH`. Null before its first duel. */
  mixed_skin: string | null;
  /** Last time the tracks were taken from Deezer. */
  synced_at: string;
  /** Whose ranking of this music counts for everyone. */
  nb_people: number;
  nb_comparisons: number;
  /** Share of the placement duels played, 0 to 1: the ranking is meaningful at 1. */
  placement_progress: number;
  /** Duels played by the track that played least: they give the record. */
  nb_rounds: number;
  /** From the last record to the next one, 0 to 1: each duel counts. */
  record_progress: number;
  /** Of anyone who ranks it. */
  last_duel_at: string | null;
}

export interface Track {
  track_id: number;
  title: string;
  artist: string;
  album: string;
  duration_sec: number;
  preview_url: string | null;
  cover_url: string | null;
  /** Null, or left out: ask `trackRelease`. */
  release_date?: string | null;
}

export interface RankedTrack {
  track: Track;
  /** Place in the album or the playlist on Deezer; a removed track leaves a hole. */
  position: number;
  elo_rating: number;
  /** Standard deviation of the rating, in points. */
  doubt: number;
  /** The same for tracks that the duels do not separate yet; null for a track on its own. */
  tie_group: number | null;
  /** On a first track far ahead of the others: one playlist in how many has such a favourite. */
  one_in: number | null;
  matches_played: number;
  wins: number;
  losses: number;
  draws: number;
}

/** A song of my own music, with the place I gave it. */
export interface SongFound {
  playlist_id: number;
  title: string;
  artist: string;
  /** Null before its first duel. */
  place: number | null;
}

/** The ratings at a few moments, evenly spaced in duels. Empty without any duel. */
export interface RatingHistory {
  /** Duels played at each moment. */
  duels: number[];
  /** Not told of the duels of friends: they never agreed to show when they play. */
  dates?: string[];
  /** By track id, the rating at each moment, from before any duel to now. */
  ratings: Record<string, number[]>;
}

/** An album as everyone ranks it. */
export interface Album {
  /** On Deezer. */
  album_id: number;
  title: string;
  artist: string;
  picture_med: string | null;
  picture_big: string | null;
  /** People whose ranking counts in the common ratings. */
  nb_people: number;
  /** My friends who rank it, whether they count there or not. */
  nb_friends: number;
}

/** One of all those of an artist. */
export interface ArtistAlbum extends Album {
  release_date: string | null;
}

/** Why an album is suggested. */
export interface Reason {
  kind: "friends" | "artist" | "taste";
  /** For "taste": the album of mine that the same people rank. */
  title: string | null;
  /** For "friends": a few of them. */
  friends: Person[];
  nb_friends: number;
}

/** What to rank next, the most promising first. */
export interface Suggestions {
  /** My albums without any duel. */
  to_start: { playlist_id: number; reason: Reason | null }[];
  /** Albums I do not have. Without a reason: only popular. */
  albums: (Album & { reason: Reason | null })[];
  mixes: MixSummary[];
}

/** Albums I do not have, by an artist I rank a lot. */
export interface ArtistSuggestion {
  artist: string;
  /** With a reason when friends rank it. */
  albums: (Album & { reason: Reason | null })[];
}

export interface AlbumRanking extends Album {
  release_date: string | null;
  /** How many people it takes to have common ratings. */
  people_needed: number;
  /** How many of the first tracks stand out together from all the others. */
  nb_favourites: number;
  /** Best score first. A score is how often a track is preferred to another one, 0 to 1; null while too few people ranked it. */
  tracks: { track: Track; /** Its place on the album, from 1. */ position: number; score: number | null; tie_group: number | null }[];
}

/** One ranking of an album or a playlist from all my duels and those of my friends. */
export interface TogetherRanking {
  /** Whose duels count, me first if mine do. Empty with fewer than two, like the tracks. */
  people: (Person & { is_guest?: boolean })[];
  tracks: RankedTrack[];
}

export interface Contender {
  track: Track;
  elo_rating: number;
  matches_played: number;
}

/** Two tracks to choose between. */
export interface Pair {
  track_a: Contender;
  track_b: Contender;
}

export interface Matchup extends Pair {
  playlist_id: number;
  /** Enough of this playlist for now: suggest something else before this duel. */
  dose_done: boolean;
}

/** A duel of one of my rankings on which people are divided: my friends, or else everyone. */
export interface DividingDuel extends Pair {
  playlist_id: number;
  /** Who prefers the first track, the closest taste first. */
  friends_a: Person[];
  friends_b: Person[];
  /** Of everyone, how many prefer the first track, 0 to 1. Null when it is about my friends. */
  share_a: number | null;
  /** What I answered today. */
  chosen: "A" | "B" | null;
  /** My answer, as long as it can be undone. */
  comparison_id: number | null;
}

/** What a friend puts first in a ranking that I do not have. */
export interface LovedSong {
  friend: Person;
  track: Track;
  /** The ranking of this friend, which I may open. */
  playlist_id: number;
  kind: Playlist["kind"];
  deezer_id: number;
  /** Of the album or the playlist. */
  title: string;
}

/** An album of the week or a song of the day, the same for everyone. `day`: of an album, its Monday; null in a search. `album`: of a song, the one it leads to. */
export interface FeaturedMusic {
  day: string | null;
  deezer_id: number;
  title: string;
  artist: string;
  album_id: number;
  album: string;
  cover_url: string | null;
}

/** For the administrators. `is_planned`: by one of them, and not shown yet. */
export type ComingFeatured = FeaturedMusic & { day: string; is_planned: boolean };

/** The same for everyone on a given day, with what makes one line about it for me. */
export interface SongOfTheDay {
  track: Pick<Track, "track_id" | "title" | "artist" | "cover_url">;
  album_id: number;
  /** Of the album. */
  title: string;
  /** Of my friends who rank this album, the one whose taste is the closest, and the place they give to the song. */
  friend: Person | null;
  friend_place: number | null;
  /** The one I give it, once I ranked the album enough. */
  my_place: number | null;
  /** Without any of these places: a song I put among my first ones and that resembles this one, and its place, 1 to 3. */
  like_title: string | null;
  like_place: number | null;
}

/** `place`: 1 for the best. `moved`: places won in 7 days, negative when lost, 0 when it stayed. */
export interface MovingTrack {
  track: Track;
  place: number;
  moved: number;
}

/** A ranking of a group of mine in which several members played lately, and which changed. */
export interface ActiveGroup {
  code: string;
  name: string;
  /** A few of the members that I may see. */
  people: Person[];
  nb_people: number;
  music: GroupMusic;
  /** What changed the most in the ranking, best first: three songs, if it has as many. */
  moves: MovingTrack[];
  /** The other members who played in it in the last 7 days, the latest first. */
  players: Person[];
}

/** The same all day long, except `group`, which follows the duels of its members. */
export interface HomeToday {
  duel: DividingDuel | null;
  song: LovedSong | null;
  day_song: SongOfTheDay | null;
  group: ActiveGroup | null;
}

/** The goal of the day and the days in a row, on my own clock. */
export interface Daily {
  /** Today. */
  day: string;
  /** How many duels, in any ranking. */
  goal: number;
  duels: number;
  /** Today is in it once its goal is reached, and is never missing. */
  streak: number;
  longest: number;
  /** The next missed day would not end the streak. */
  has_rest: boolean;
  /** The last seven days, today last. */
  week: { day: string; is_reached: boolean; is_forgiven: boolean }[];
}

/** Which of my rankings a mix draws its duels from. */
export type MixKind = "classic" | "records" | "forgotten" | "new";

/** A mix I have enough music for. `playlist_ids`: a few of its rankings, those that say best what it is first. */
export interface MixSummary {
  kind: MixKind;
  playlist_ids: number[];
}

/** `kinds`: the mixes I have enough music for. */
export type MixMatchup = Matchup & { kinds: MixKind[] };

/** "A" is the left track, "+" much better, "D" can't choose, "S" skipped: no rating changes. */
export type Verdict = "A+" | "A" | "D" | "B" | "B+" | "S";

/** `key`: made by the device, so that an answer sent twice counts once. `waiting`: see `nextMatchup`. */
export interface AnswerSent {
  track_a_id: number;
  track_b_id: number;
  result: Verdict;
  replaces?: number;
  key?: string;
  /** When it was given, on the clock of the device. Now, when nothing says it. */
  day?: string;
  waiting?: string[];
}

/** A track in the ranking, before and after an answer. */
export interface PlacedTrack {
  track: Track;
  rating_before: number;
  elo_rating: number;
  place_before: number;
  /** From 1, as in the ranking. */
  place: number;
  matches_played: number;
}

/** What an answer changed in the ranking, as the ranking itself now shows it. */
export interface RankingMove {
  /** The preferred track; without one, the one that gained the most. */
  track_id: number;
  /** That track, those around its new place and the other one of the duel, best first. */
  around: PlacedTrack[];
}

/** What an answer changed. */
export interface Change {
  comparison_id: number;
  result: Verdict;
  rating_a_before: number;
  rating_b_before: number;
  rating_a_after: number;
  rating_b_after: number;
  /** Null for a skipped duel, or when the server could not tell. */
  move: RankingMove | null;
}

export interface MatchupResult extends Change {
  /** Figures of the playlist after this duel. Like `next`, null when they have to be asked for. */
  nb_comparisons: number | null;
  placement_progress: number | null;
  nb_rounds: number | null;
  record_progress: number | null;
  /** Null when the server could not find it at once, for instance because its previews have to be renewed. */
  next: Matchup | null;
}

/** Where the tracks that stand out most in all my rankings meet. */
export interface Final {
  /** How many more rankings it takes to open it; 0 once it is open. */
  rankings_needed: number;
  /** Played to its end once: the favourites of my profile come from it. */
  is_decided: boolean;
  /** Nobody is left to place. Newcomers open it again. */
  is_over: boolean;
  /** 0 to 1. */
  progress: number;
  /** Best first, once they have played. */
  finalists: { track: Track; playlist_id: number; playlist_title: string; is_settled: boolean }[];
}

/** The first song that stands out most of all my rankings. */
export interface ClearestFavourite {
  track: Track;
  playlist_id: number;
  playlist_title: string;
  /** Of all the songs of its ranking, this one first. */
  ratings: number[];
}

export interface FinalMatchup extends Pair {
  /** This duel only makes the result more precise. */
  is_over: boolean;
}

export interface FinalResult extends Change {
  progress: number;
  /** Null when its previews have to be renewed first: it then has to be asked for. */
  next: FinalMatchup | null;
}

export interface ImportIssue {
  title: string;
  artist: string;
  reason: string;
}

export interface ImportReport {
  status: "imported" | "exists";
  playlist: Playlist;
  skipped: ImportIssue[];
  without_preview: ImportIssue[];
}

/** What a link of Deezer leads to. */
export interface DeezerLink {
  kind: Playlist["kind"] | "profile";
  deezer_id: number;
}

/** An album or a playlist that can be imported. */
export interface DeezerList {
  kind: Playlist["kind"];
  deezer_id: number;
  title: string;
  /** Artist of an album, creator of a playlist. */
  author: string | null;
  nb_tracks: number;
  picture_med: string | null;
  picture_big: string | null;
  /** A playlist made by someone else. */
  is_followed: boolean;
  /** The favourite tracks of someone: hidden unless they choose otherwise. Unknown to an older server. */
  is_loved?: boolean;
}

export interface DeezerProfile {
  deezer_id: number;
  name: string;
  /** Favourites, the latest added first. */
  albums: DeezerList[];
  /** Public ones, their own first. */
  playlists: DeezerList[];
}

export type SyncedTrack = Pick<Track, "track_id" | "title" | "artist" | "cover_url">;

/** What changed on Deezer since the last update. */
export interface SyncReport {
  playlist: Playlist;
  added: SyncedTrack[];
  returned: SyncedTrack[];
  gone: SyncedTrack[];
}

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// --- session token ---

const listeners = new Set<() => void>();

export const session = {
  get: () => device().token.read(),
  set(token: string) {
    device().token.write(token);
    listeners.forEach((l) => l());
  },
  clear() {
    device().token.erase();
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    const stop = device().token.watch?.(listener);
    return () => {
      listeners.delete(listener);
      stop?.();
    };
  },
};

// --- requests ---

function errorMessage(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const { detail, errors } = body as { detail?: unknown; errors?: { msg?: string }[] };
    const first = errors?.[0]?.msg;
    if (first) return first;
    if (typeof detail === "string") return detail;
  }
  if (status === 429) return t("Too many attempts. Wait a minute and try again.");
  return status >= 500 ? t("The server had a problem. Try again in a moment.") : t("Something went wrong.");
}

/** `URLSearchParams` is not whole on a phone. */
const ahead = (params: Record<string, string>, waiting: string[]) =>
  [...Object.entries(params), ...waiting.map((duel) => ["waiting", duel] as const)].map((pair) => pair.join("=")).join("&");

async function request<T>(method: string, path: string, body?: unknown, token = session.get()): Promise<T> {
  const headers: Record<string, string> = { "Accept-Language": language() };
  if (token) headers.Authorization = `Bearer ${token}`; // not shown
  const { site, version, model, onOutdated } = device();
  if (version) headers["X-App-Version"] = version;
  if (model) headers["X-Device-Model"] = model;
  const file = body instanceof Blob;
  if (body !== undefined) headers["Content-Type"] = file ? body.type : "application/json";

  let response: Response;
  try {
    response = await fetch(`${site}/api/v1${path}`, {
      method,
      headers,
      body: body === undefined || file ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(t("Can't reach the server. Check your connection."), 0);
  }

  // The same session goes on, with a younger token. Nobody is told: nothing changes on screen.
  const renewed = response.headers.get("X-New-Token");
  if (renewed && token && session.get() === token) device().token.write(renewed);

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 426) onOutdated?.();
    // An expired session, not a wrong password: those requests carry no token.
    if (response.status === 401 && token && session.get() === token) session.clear();
    throw new ApiError(errorMessage(data, response.status), response.status);
  }
  return data as T;
}

/** What Apple gave to the phone when its owner agreed, a moment ago. */
export interface AppleProof {
  identity_token: string;
  /** Apple was given its SHA-256. */
  nonce: string;
  code?: string;
}
/** That the person is there, and not someone who found an open session. */
export type Confirmation = { current_password: string } | { apple: AppleProof };

type Token = { access_token: string };
/** `guest_came_along`: whether what a guest did is in the account now. Null when there was no guest. */
export type SignedIn = Token & { guest_came_along?: boolean | null };
/** Someone signs in: the session of the guest they were goes along, for what they did to follow. Not as the session of the request, which a wrong password would end. */
const signIn = <Answer extends SignedIn = SignedIn>(path: string, body: object) => request<Answer>("POST", path, { ...body, guest: session.get() ?? undefined }, null);

export const api = {
  /** Refuses an address that is not valid, or that already has an account. */
  checkEmail: (email: string) => request<null>("POST", "/auth/email-check", { email }),
  register: (body: { email: string; password: string }) =>
    request<Token>("POST", "/auth/register", body),
  login: (body: { email: string; password: string }) => signIn("/auth/login", body),
  /** The server and its database sleep when nobody comes, and take seconds to wake up. Asked before they are needed; nobody waits for it. */
  wake: () => void request<null>("POST", "/auth/wake").catch(() => undefined),
  demoStatus: () => request<{ enabled: boolean; test_accounts?: string[] }>("GET", "/auth/demo"),
  startDemo: () => request<Token>("POST", "/auth/demo"),
  /** For the mobile app: with nothing to rank yet, and kept as long as they come back. */
  startAsGuest: () => request<Token>("POST", "/auth/guest"),
  /** In test mode only. */
  /** 409 when the address of this Apple account already has an account here: its password, once, links both. */
  signInWithApple: (body: AppleProof & { password?: string }) => signIn<SignedIn & { is_new: boolean }>("/auth/apple", body),
  testLogin: (username: string) => signIn("/auth/test-login", { username }),
  convertGuest: (body: { email: string; password: string }) =>
    request<Token>("POST", "/auth/convert", body),
  me: () => request<User>("GET", "/users/me"),
  updateMe: (body: { username?: string; email?: string; current_password?: string; is_suggested?: boolean; visibility?: Visibility; open_hours?: number } & { [network in keyof Socials]?: string }) => request<User>("PATCH", "/users/me", body),
  chooseAvatar: (design: string) => request<User>("PUT", "/users/me/avatar", { design }),
  /** For an account just created, whose session is not open yet. */
  chooseName: (username: string, token: string) => request<User>("PATCH", "/users/me", { username }, token),

  changePassword: (body: Confirmation & { new_password: string }) => request<Token>("POST", "/users/me/password", body),
  /** The address that Apple gave to this phone. `is_test`: an app built to be tried. `utc_offset`: minutes its clock is ahead of UTC. */
  /** `language`: that of the notices there. */
  rememberDevice: (device: { token: string; is_test: boolean; utc_offset: number; language: Language }) => request<null>("PUT", "/users/me/devices", device),
  forgetDevice: (token: string) => request<null>("DELETE", `/users/me/devices/${token}`),
  deleteAccount: (confirmation: Confirmation) => request<null>("DELETE", "/users/me", confirmation),

  /** The link may be a short one, or come with text. */
  openDeezerLink: (link: string) => request<DeezerLink>("POST", "/playlists/link", { link }),
  /** Both ask Deezer, whose quota is shared by everyone. */
  deezerProfile: () => request<DeezerProfile>("GET", "/users/me/deezer-profile"),
  chooseDeezerProfile: (deezer_id: number) => request<DeezerProfile>("PUT", "/users/me/deezer-profile", { deezer_id }),
  forgetDeezerProfile: () => request<null>("DELETE", "/users/me/deezer-profile"),

  playlists: () => request<Playlist[]>("GET", "/playlists"),
  /** Songs of my own music by their title: one per ranking. */
  searchSongs: (q: string) => request<SongFound[]>("GET", `/playlists/songs?q=${encodeURIComponent(q)}`),
  playlist: (id: number) => request<Playlist>("GET", `/playlists/${id}`),
  playlistTracks: (id: number) => request<RankedTrack[]>("GET", `/playlists/${id}/tracks`),
  /** Those of any public playlist of Deezer, in its order, whether I rank it or not. */
  songsInOrder: (deezerId: number) => request<Track[]>("GET", `/playlists/deezer/${deezerId}`),
  /** `isHidden`: only I see it. Not told, the server hides the favourite tracks of someone only. */
  importPlaylist: (link: string, overwrite: boolean, isHidden?: boolean) =>
    request<ImportReport>("POST", "/playlists/import", { link, overwrite, is_hidden: isHidden }),
  updatePlaylist: (id: number, body: { title?: string; cover_url?: string | null; is_hidden?: boolean; is_archived?: boolean; record_skin?: string | null }) =>
    request<Playlist>("PATCH", `/playlists/${id}`, body),
  uploadCover: (id: number, image: Blob) => request<Playlist>("PUT", `/playlists/${id}/cover`, image),
  deletePlaylist: (id: number) => request<{ ok: true }>("DELETE", `/playlists/${id}`),
  syncPlaylist: (id: number) => request<SyncReport>("POST", `/playlists/${id}/sync`),
  removeTrack: (id: number, trackId: number) => request<Playlist>("DELETE", `/playlists/${id}/tracks/${trackId}`),

  /** Among the albums ranked here. */
  /** Others each time. */
  discoverAlbums: () => request<Album[]>("GET", "/albums/discover"),
  searchAlbums: (q: string) => request<Album[]>("GET", `/albums?q=${encodeURIComponent(q)}`),
  /** Among all those of Deezer, whose quota is shared by everyone: once the typing stops, not at each letter. */
  searchDeezer: (q: string) => request<Album[]>("GET", `/albums/deezer?q=${encodeURIComponent(q)}`),
  /** All of them but the singles, the latest first. From Deezer too. */
  albumsOfArtist: (name: string) => request<ArtistAlbum[]>("GET", `/albums/artist?name=${encodeURIComponent(name)}`),
  album: (id: number) => request<AlbumRanking>("GET", `/albums/${id}`),

  toRank: () => request<Suggestions>("GET", "/suggestions"),
  homeToday: () => request<HomeToday>("GET", "/home/today"),
  /** `day`: today, on the clock of the device. */
  daily: (day: string) => request<Daily>("GET", `/home/daily?day=${day}`),
  /** The album of the week, and those of the weeks around it. */
  weeks: () => request<FeaturedMusic[]>("GET", "/home/weeks"),
  /** May ask Deezer. Null when there is nothing to show. */
  moreFromArtist: () => request<ArtistSuggestion | null>("GET", "/suggestions/artist"),

  history: (id: number) => request<RatingHistory>("GET", `/playlists/${id}/history`),

  /** The link to send: always the same one for a ranking and a choice. */
  createInvite: (id: number, befriends: boolean) => request<{ token: string; answers: Person[] }>("POST", `/playlists/${id}/invites`, { befriends }),
  invite: (token: string) => request<Invite>("GET", `/invites/${token}`),
  /** Signed out: a guest account comes with the music to rank. */
  startInviteAsGuest: (token: string) => request<{ playlist_id: number; access_token: string }>("POST", `/invites/${token}/guest`),
  startInvite: (token: string) => request<{ playlist_id: number }>("POST", `/invites/${token}/start`),
  /** With the sender, or with someone else who answered. */
  inviteComparison: (token: string, person?: number) => request<InviteComparison>("GET", `/invites/${token}/comparison${person ? `?person=${person}` : ""}`),
  inviteGroup: (token: string) => request<InviteGroup>("GET", `/invites/${token}/group`),
  /** What a guest is called by the others. */
  nameInInvite: (token: string, name: string) => request<null>("PUT", `/invites/${token}/name`, { name }),
  inviteNews: () => request<InviteNews[]>("GET", "/invites"),
  asks: () => request<InviteAsks>("GET", "/invites/asks"),
  /** Asks a friend to rank an album that I rank. */
  askToRank: (id: number, user_id: number) => request<InviteAsks>("POST", `/playlists/${id}/asks`, { user_id }),
  takeBackAsk: (id: number, user_id: number) => request<InviteAsks>("DELETE", `/playlists/${id}/asks/${user_id}`),
  /** The friend who asked is not told. */
  putAskAway: (token: string) => request<InviteAsks>("DELETE", `/invites/${token}/ask`),
  /** Accepts the friendship offered with the link. */
  acceptInviteFriend: (token: string) => request<null>("POST", `/invites/${token}/friend`),

  profile: (code: string) => request<Profile | HiddenProfile>("GET", `/profiles?code=${encodeURIComponent(code)}`),
  /** Null without enough in common. */
  comparison: (code: string) => request<Comparison | null>("GET", `/profiles/comparison?code=${encodeURIComponent(code)}`),
  profilePlaylists: (code: string, kind: Playlist["kind"]) =>
    request<ProfilePlaylist[]>("GET", `/profiles/playlists?code=${encodeURIComponent(code)}&kind=${kind}`),
  suggestions: () => request<Suggestion[]>("GET", "/friends/suggestions"),
  tasteMap: () => request<TasteMap>("GET", "/taste/map"),
  tasteDots: (version: number, { level, column, row }: TasteSquare) =>
    request<TasteDots>("GET", `/taste/map/dots?version=${version}&level=${level}&column=${column}&row=${row}`),
  similarPeople: () => request<SimilarPerson[]>("GET", "/friends/similar"),
  /** Those whose name is close to the text. */
  searchPeople: (q: string) => request<Person[]>("GET", `/friends/search?q=${encodeURIComponent(q)}`),
  friends: () => request<Friends>("GET", "/friends"),
  friendTastes: () => request<FriendTaste[]>("GET", "/friends/tastes"),
  /** The latest first, with how alike we are on the music I rank too. */
  friendActivity: () => request<FriendActivity[]>("GET", "/friends/activity"),
  putAway: () => request<PutAway[]>("GET", "/put-away"),
  /** No longer suggested. */
  addPutAway: (what: PutAway) => request<PutAway[]>("POST", "/put-away", what),
  /** I changed my mind. */
  removePutAway: ({ kind, target_id, friend_id }: PutAway) => request<PutAway[]>("DELETE", `/put-away/${kind}/${target_id}?friend_id=${friend_id}`),
  friendRankings: (kind: Playlist["kind"], deezerId: number) =>
    request<FriendRanking[]>("GET", `/friends/rankings?kind=${kind}&deezer_id=${deezerId}`),
  together: (kind: Playlist["kind"], deezerId: number) => request<TogetherRanking>("GET", `/friends/together?kind=${kind}&deezer_id=${deezerId}`),
  togetherHistory: (kind: Playlist["kind"], deezerId: number) =>
    request<RatingHistory>("GET", `/friends/together/history?kind=${kind}&deezer_id=${deezerId}`),
  /** Who ranks an album in public, friends or not, the most duels first. */
  /** Those I am in, the latest first. */
  groups: () => request<GroupMine[]>("GET", "/groups"),
  searchGroups: (q: string) => request<GroupCard[]>("GET", `/groups/search?q=${encodeURIComponent(q)}`),
  /** Those I am in where this music has a ranking. */
  groupsAbout: (kind: Playlist["kind"], deezerId: number) => request<GroupCard[]>("GET", `/groups/about?kind=${kind}&deezer_id=${deezerId}`),
  /** `playlist_id`: a ranking of mine, the first one proposed. `invite`: friends of mine. */
  createGroup: (body: { name: string; is_open: boolean; playlist_id?: number; invite?: number[] }) => request<GroupPage>("POST", "/groups", body),
  group: (code: string) => request<GroupPage>("GET", `/groups/${code}`),
  /** Without a session. */
  groupPreview: (code: string) => request<GroupPreview>("GET", `/groups/${code}/preview`),
  updateGroup: (code: string, body: { name?: string; is_open?: boolean }) => request<GroupPage>("PATCH", `/groups/${code}`, body),
  /** For everyone. */
  endGroup: (code: string) => request<null>("DELETE", `/groups/${code}`),
  joinGroup: (code: string) => request<GroupPage>("POST", `/groups/${code}/join`),
  /** Those that wait for my answer, the latest first. */
  groupInvites: () => request<GroupInvited[]>("GET", "/groups/invites"),
  inviteToGroup: (code: string, user_ids: number[]) => request<GroupPage>("POST", `/groups/${code}/invites`, { user_ids }),
  takeBackGroupInvite: (code: string, userId: number) => request<GroupPage>("DELETE", `/groups/${code}/invites/${userId}`),
  /** Nobody is told. */
  putGroupInviteAway: (code: string) => request<GroupInvited[]>("DELETE", `/groups/${code}/invite`),
  /** The codes of my groups to which this music is proposed. */
  groupsProposed: (kind: Playlist["kind"], deezerId: number) => request<string[]>("GET", `/groups/proposed?kind=${kind}&deezer_id=${deezerId}`),
  /** For the group to rank it together: a ranking of mine, or any album of Deezer. */
  proposeToGroup: (code: string, music: { playlist_id: number } | { album_id: number }) => request<GroupPage>("POST", `/groups/${code}/music`, music),
  withdrawFromGroup: (code: string, kind: Playlist["kind"], deezerId: number) => request<GroupPage>("DELETE", `/groups/${code}/music?kind=${kind}&deezer_id=${deezerId}`),
  /** Signed out: a guest account comes with it. */
  joinGroupAsGuest: (code: string) => request<{ playlist_id: number | null; access_token: string }>("POST", `/groups/${code}/guest`),
  leaveGroup: (code: string) => request<null>("POST", `/groups/${code}/leave`),
  removeMember: (code: string, userId: number) => request<GroupPage>("DELETE", `/groups/${code}/members/${userId}`),
  /** Whether a member manages the group: refused for the last one who does. */
  setManager: (code: string, userId: number, isManager: boolean) => request<GroupPage>(isManager ? "PUT" : "DELETE", `/groups/${code}/managers/${userId}`),
  groupPodiums: (code: string) => request<GroupPodium[]>("GET", `/groups/${code}/podiums`),
  groupRanking: (code: string, kind: Playlist["kind"], deezerId: number) =>
    request<GroupRanking>("GET", `/groups/${code}/ranking?kind=${kind}&deezer_id=${deezerId}`),
  groupHistory: (code: string, kind: Playlist["kind"], deezerId: number) =>
    request<RatingHistory>("GET", `/groups/${code}/ranking/history?kind=${kind}&deezer_id=${deezerId}`),
  /** The whole collection; those just earned are given by this request. Some are earned at night: it tells what time it is here. */
  skins: () => request<Skin[]>("GET", `/skins?zone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`),
  markSkinsSeen: (kind: "records" | "eyes") => request<null>("POST", `/skins/seen?kind=${kind}`),
  /** In test mode only: every skin, or only those earned again. */
  unlockSkins: (all: boolean) => request<null>(all ? "POST" : "DELETE", "/skins/all"),
  chooseSkin: (skin: string) => request<User>("PUT", "/users/me/skin", { skin }),
  /** Sends a request, or accepts the one this person already sent. */
  addFriend: (code: string) => request<Friends>("POST", "/friends", { code }),
  acceptFriend: (userId: number) => request<Friends>("POST", `/friends/${userId}/accept`),
  /** Ends a friendship, declines a request or takes one back. */
  removeFriend: (userId: number) => request<Friends>("DELETE", `/friends/${userId}`),
  /** Those I blocked, the latest first. */
  blocked: () => request<Person[]>("GET", "/blocks"),
  /** Ends the friendship too. */
  block: (code: string) => request<null>("POST", "/blocks", { code }),
  unblock: (userId: number) => request<null>("DELETE", `/blocks/${userId}`),
  sendFeedback: (body: { kind: FeedbackKind; words: string }) => request<null>("POST", "/feedback", body),
  report: (body: { code: string; reason: ReportReason; details: string }) => request<null>("POST", "/reports", body),

  adminOverview: (days: AdminDays) => request<AdminOverview>("GET", `/admin/overview?days=${days}`),
  adminGrowth: (days: AdminDays) => request<AdminGrowth>("GET", `/admin/growth?days=${days}`),
  adminMusic: (days: AdminDays) => request<AdminMusic>("GET", `/admin/music?days=${days}`),
  adminDeezer: (days: AdminDays) => request<AdminDeezer>("GET", `/admin/deezer?days=${days}`),
  adminVisits: (days: AdminDays) => request<AdminVisits>("GET", `/admin/visits?days=${days}`),
  adminOrigins: (days: AdminDays) => request<AdminOrigins>("GET", `/admin/origins?days=${days}`),
  adminEvolution: (figure: AdminFigureName, days: AdminDays) => request<AdminDayFigure[]>("GET", `/admin/evolution?figure=${figure}&days=${days}`),
  adminSystem: () => request<AdminSystem>("GET", "/admin/system"),
  adminReports: () => request<ReportedPerson[]>("GET", "/admin/reports"),
  /** Handled: erases what was said of this person. */
  dismissReports: (code: string) => request<null>("DELETE", `/admin/reports/${encodeURIComponent(code)}`),
  adminFeedback: () => request<Feedback[]>("GET", "/admin/feedback"),
  /** Handled: erases it. */
  closeFeedback: (id: number) => request<null>("DELETE", `/admin/feedback/${id}`),
  /** What Home shows to everyone: now, then next. */
  adminFeatured: (kind: "album" | "track") => request<ComingFeatured[]>("GET", `/admin/featured/${kind}`),
  /** May ask Deezer. */
  searchFeatured: (kind: "album" | "track", text: string) => request<FeaturedMusic[]>("GET", `/admin/featured/${kind}/search?q=${encodeURIComponent(text)}`),
  planFeatured: (kind: "album" | "track", day: string, deezer_id: number) => request<null>("PUT", `/admin/featured/${kind}/${day}`, { deezer_id }),
  /** Another one instead, chosen by Choosy too. */
  drawFeatured: (kind: "album" | "track", day: string) => request<null>("POST", `/admin/featured/${kind}/${day}/draw`),
  /** No longer planned. */
  leaveFeatured: (kind: "album" | "track", day: string) => request<null>("DELETE", `/admin/featured/${kind}/${day}`),
  suspend: (code: string) => request<null>("PUT", `/admin/suspended/${encodeURIComponent(code)}`),
  /** For everyone, with all their rankings of it. */
  deleteForAll: ({ kind, deezer_id }: Pick<Playlist, "kind" | "deezer_id">) => request<null>("DELETE", `/admin/music/${kind}/${deezer_id}`),
  restore: (code: string) => request<null>("DELETE", `/admin/suspended/${encodeURIComponent(code)}`),

  trackPreview: (trackId: number) => request<{ preview_url: string }>("GET", `/tracks/${trackId}/preview`),
  /** When its album came out. Null: Deezer does not know. */
  trackRelease: (trackId: number) => request<{ release_date: string | null }>("GET", `/tracks/${trackId}/release`),
  /** I go to Deezer to listen: only counted, neither who nor what. */
  openedDeezer: (kind: DeezerKind) => request<null>("POST", `/tracks/deezer/${kind}`),
  /** `waiting`: the duels already on the device, as "12-31", oldest first. This one comes after them. */
  nextMatchup: (id: number, waiting: string[] = []) => request<Matchup>("GET", `/matchups/next?${ahead({ playlist_id: String(id) }, waiting)}`),
  /** `after`: the playlist of the duel on screen, to have the next one ready. `waiting`: as above, with their ranking first, as "7-12-31". */
  nextInMix: (kind: MixKind, after?: number, waiting: string[] = []) =>
    request<MixMatchup>("GET", `/matchups/mix?${ahead({ kind, ...(after && { after: String(after) }) }, waiting)}`),
  submitResult: (body: AnswerSent & { playlist_id: number; first_heard?: "A" | "B" }) =>
    request<MatchupResult>("POST", "/matchups/result", { day: ownDay(), ...body }),
  /** `day`: the one said with the answer. */
  undoResult: (comparisonId: number, day = ownDay()) => request<{ ok: true }>("DELETE", `/matchups/${comparisonId}?day=${day}`),

  final: () => request<Final>("GET", "/final"),
  clearestFavourite: () => request<ClearestFavourite | null>("GET", "/final/clearest"),
  nextFinalDuel: (waiting: string[] = []) => request<FinalMatchup>("GET", `/final/next?${ahead({}, waiting)}`),
  submitFinalResult: (body: AnswerSent) => request<FinalResult>("POST", "/final/result", { day: ownDay(), ...body }),
  undoFinalResult: (comparisonId: number, day = ownDay()) => request<{ ok: true }>("DELETE", `/final/${comparisonId}?day=${day}`),
};
