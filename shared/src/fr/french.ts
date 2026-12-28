import type { French } from "../i18n";
import { account } from "./account";
import { duel } from "./duel";
import { groups } from "./groups";
import { home } from "./home";
import { how } from "./how";
import { invites } from "./invites";
import { maths } from "./maths";
import { music } from "./music";
import { people } from "./people";
import { ranking } from "./ranking";
import { records } from "./records";
import { rest } from "./rest";
import { words } from "./words";

/** Apart, for the test that looks for a sentence said in two of them. */
export const AREAS = { words, how, maths, home, duel, ranking, records, people, invites, groups, account, music, rest };

/** Every French sentence, by its English one. */
export const FRENCH: French = Object.assign({}, ...Object.values(AREAS));
