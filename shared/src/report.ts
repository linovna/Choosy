import type { ReportReason } from "./api";
import { phrase, type Phrase } from "./i18n";

/** What can be wrong with someone, in the order in which it is asked. */
export const REPORT_REASONS: Record<ReportReason, Phrase> = {
  content: phrase("Offensive name, picture or title"),
  harassment: phrase("Harassment"),
  impersonation: phrase("Pretends to be someone else"),
  spam: phrase("Spam or fake account"),
  other: phrase("Something else"),
};
