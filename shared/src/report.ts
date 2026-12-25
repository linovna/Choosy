import type { ReportReason } from "./api";

/** What can be wrong with someone, in the order in which it is asked. */
export const REPORT_REASONS: Record<ReportReason, string> = {
  content: "Offensive name, picture or title",
  harassment: "Harassment",
  impersonation: "Pretends to be someone else",
  spam: "Spam or fake account",
  other: "Something else",
};
