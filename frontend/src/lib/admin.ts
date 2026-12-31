import { useSearchParams } from "react-router";
import { PERIODS } from "@choosy/shared/admin";
import type { AdminDays } from "@choosy/shared/api";

export { daysNamed, PERIODS, scaleOf } from "@choosy/shared/admin";
export const periodName = (days: AdminDays) => `Last ${days} days`;

/** The period of the admin pages, in their address: it stays from one tab to the next. */
export function usePeriod(): [AdminDays, (days: AdminDays) => void] {
  const [params, setParams] = useSearchParams();
  const days = PERIODS.find((n) => String(n) === params.get("days")) ?? 30;
  return [days, (n) => setParams({ days: String(n) }, { replace: true, preventScrollReset: true })];
}
