export type Order = 'level' | 'mushaf'

/**
 * level: lembar I3 order (Prioritas, then Level 1–3, shortest first) — the list as written.
 * mushaf: Al-Fatihah first, then backwards from the end of the mushaf (An-Nas, Al-Falaq, …),
 * the order commonly used at TK/Ummi/SD.
 */
export function orderSurahs<T extends { number: number }>(list: T[], order: Order): T[] {
  if (order === 'level') return list
  const fatihah = list.filter((s) => s.number === 1)
  return [...fatihah, ...list.filter((s) => s.number !== 1).sort((a, b) => b.number - a.number)]
}
