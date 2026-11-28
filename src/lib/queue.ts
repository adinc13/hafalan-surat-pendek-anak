export type Part = { start: number; end: number }
export type Surah = {
  id: string
  number: number
  latin: string
  level: string
  audio: string
  opening: Part & { label: string; text: string }
  ayat: (Part & { n: number; text: string })[]
}

/** What to play: the whole surah, the opening, one ayah, or build-up 1, 1–2, 1–3 … */
export type Mode = { kind: 'full' } | { kind: 'opening' } | { kind: 'ayat'; n: number } | { kind: 'sambung' }
export type QueueItem = Part & { label: string }

/** Ranges of the mp3 to play in order; each step is repeated `repeat` times. */
export function buildQueue(s: Surah, mode: Mode, repeat: number): QueueItem[] {
  const last = s.ayat[s.ayat.length - 1]
  let steps: QueueItem[]
  if (mode.kind === 'full') steps = [{ start: s.opening.start, end: last.end, label: 'Semua' }]
  else if (mode.kind === 'opening') steps = [{ start: s.opening.start, end: s.opening.end, label: s.opening.label }]
  else if (mode.kind === 'ayat') {
    const a = s.ayat[mode.n - 1]
    steps = [{ start: a.start, end: a.end, label: `Ayat ${a.n}` }]
  } else {
    steps = s.ayat.map((a) => ({ start: s.ayat[0].start, end: a.end, label: a.n === 1 ? 'Ayat 1' : `Ayat 1–${a.n}` }))
  }
  return steps.flatMap((step) => Array.from({ length: repeat }, () => step))
}

/** Which part is heard at time t: 0 = opening, n = ayah n (the pause after a part still counts), null = before. */
export function ayatAt(s: Surah, t: number): number | null {
  const starts = [s.opening.start, ...s.ayat.map((a) => a.start)]
  let found: number | null = null
  starts.forEach((start, i) => {
    if (t >= start) found = i
  })
  return found
}
