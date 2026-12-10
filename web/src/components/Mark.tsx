/** The Payhold seal: a vault door reduced to three strokes. */
export function Mark({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} focusable="false" aria-hidden="true">
      <path d="M4 14c0-5 3.6-9 8-9s8 4 8 9" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 14h16" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 18h8" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
