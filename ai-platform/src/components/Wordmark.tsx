/** ModelCorp's logo: an m whose last leg ends in a dot. The files for use elsewhere are in brand/. */
export const Mark = ({ dot = "currentColor", ...at }: { dot?: string; x?: number; y?: number; width?: number; height?: number; className?: string }) => (
  <svg viewBox="0 0 244 180" aria-hidden {...at}>
    <path d="M20 158V72A50 50 0 0 1 120 72V158M120 72A50 50 0 0 1 220 72V100" fill="none" stroke="var(--mark, var(--brand))" strokeWidth="40" strokeLinecap="round" />
    <circle cx="220" cy="155" r="23" fill={dot} />
  </svg>
);

export const Wordmark = () => (
  <>
    <Mark className="mark-m" />
    modelcorp
  </>
);
