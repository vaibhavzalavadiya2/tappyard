export const UTTARAYAN_BANNER = {
  label: 'Uttarayan special',
  startIso: '2027-01-01',
  endIso: '2027-01-20',
} as const;

/** Check whether today falls within the Uttarayan special banner window (1 Jan - 20 Jan 2027). */
export function isUttarayanSpecialActive(now: Date = new Date()): boolean {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const ymd = `${y}-${m}-${d}`;
  return ymd >= UTTARAYAN_BANNER.startIso && ymd <= UTTARAYAN_BANNER.endIso;
}
