/** Ids y fechas fijas para los fixtures (uuid con formato v7, todos de ejemplo). */
export function exampleId(n: number): string {
  return `0193a1b2-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
}

/** Una fecha de ejemplo, `n` minutos después del 7/12/2026 a las 12:00 UTC. */
export function exampleAt(n: number): string {
  return new Date(Date.UTC(2026, 11, 7, 12, n)).toISOString();
}
