/** Compact number formatting matching night-arcade quota & score readouts. */
export function fmt(n: number): string {
  const safe = Number.isFinite(n) ? Math.floor(n) : 0;
  if (Math.abs(safe) >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(safe % 1_000_000 === 0 ? 0 : 2).replace(/\.?0+$/, '')}M`;
  }
  return safe.toLocaleString('en-US');
}
