import type { RecordName } from "./api";
import { phrase, t } from "./i18n";

const METALS = { gold: phrase("gold"), platinum: phrase("platinum"), diamond: phrase("diamond") };
const ALONE = { gold: phrase("Gold"), platinum: phrase("Platinum"), diamond: phrase("Diamond") };
const TO_WIN = { gold: phrase("gold // what is won next"), platinum: phrase("platinum // what is won next"), diamond: phrase("diamond // what is won next") };
const WHOLE = { gold: phrase("Gold record"), platinum: phrase("Platinum record"), diamond: phrase("Diamond record") };

/** "gold", in a sentence. In French "or": "un disque d’or". */
export const metalOf = (record: RecordName) => t(METALS[record]);
/** "Gold", alone. */
export const nameOf = (record: RecordName) => t(ALONE[record]);
/** What is still to win: "12 duels to gold". In French "l’or", "le platine". */
export const goalOf = (record: RecordName) => t(TO_WIN[record]);
/** "Gold record" */
export const recordTitle = (record: RecordName) => t(WHOLE[record]);
