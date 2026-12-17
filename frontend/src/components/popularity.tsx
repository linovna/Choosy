const DOTS = 5;
const STEP = 14;
/** From the point of an empty dot to a full one. */
const SMALL = 1.75;
const FULL = 5;

/** A mark out of ten, as five dots. The last one grows with what is left: a dot cut in two would look broken at this size. */
export function PopularityDots({ mark, className }: { mark: number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${STEP * (DOTS - 1) + 2 * FULL} ${2 * FULL}`} fill="currentColor" className={className} aria-hidden>
      {Array.from({ length: DOTS }, (_, i) => {
        const share = Math.max(0, Math.min(1, (mark * DOTS) / 10 - i));
        return <circle key={i} cx={FULL + STEP * i} cy={FULL} r={SMALL + (FULL - SMALL) * share} opacity={share > 0 ? 1 : 0.28} />;
      })}
    </svg>
  );
}
