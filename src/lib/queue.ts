export type Part = { start: number; end: number }
export type Surah = {
  id: string
  number: number
  latin: string
  level: string
  audio: string
  /** Basmalah before ayah 1 (null for Al-Fatihah, where it is ayah 1). */
  opening: (Part & { label: string; text: string; latin: string }) | null
  ayat: (Part & { n: number; text: string; latin: string; translation: string })[]
}

/** What to play: the whole surah, the opening, one ayah, or build-up 1, 1–2, 1–3 … */
export type Mode =
  | { kind: 'full' } | { kind: 'opening' } | { kind: 'ayat'; n: number } | { kind: 'sambung' }
  | { kind: 'murajaah'; name: string } // several surahs in a row; name = 'Semua surat' or the level
/** pause = the "your turn" gap may follow this item (end of a step). surah = set in murajaah playlists. */
export type QueueItem = Part & { label: string; pause: boolean; surah?: Surah }
export type QueueOptions = {
  /** Play "all" ayah by ayah (needed for "repeat each ayah" and "your turn"). */
  byAyah?: boolean
  /** Short gaps: never play a multi-ayah range, so the ~2 s silences between ayat are skipped. */
  short?: boolean
}

/** Ranges of the mp3 to play in order; each step (one item or a block of ayat) is repeated `repeat` times. */
export function buildQueue(s: Surah, mode: Mode, repeat: number, opts: QueueOptions = {}): QueueItem[] {
  const ayah = (n: number): Omit<QueueItem, 'pause'> => {
    const a = s.ayat[n - 1]
    return { start: a.start, end: a.end, label: `Ayat ${a.n}` }
  }
  const upTo = (k: number) => Array.from({ length: k }, (_, i) => ayah(i + 1))
  const last = s.ayat[s.ayat.length - 1]
  const first = s.opening ?? s.ayat[0]
  let steps: Omit<QueueItem, 'pause'>[][] // each step is a block played as a whole
  if (mode.kind === 'full' && (opts.byAyah || opts.short || repeat > 1)) steps = s.ayat.map((a) => [ayah(a.n)])
  else if (mode.kind === 'full') steps = [[{ start: first.start, end: last.end, label: 'Semua' }]]
  else if (mode.kind === 'opening') steps = s.opening ? [[{ start: s.opening.start, end: s.opening.end, label: s.opening.label }]] : []
  else if (mode.kind === 'ayat') steps = [[ayah(mode.n)]]
  else if (opts.short) steps = s.ayat.map((a) => upTo(a.n))
  else steps = s.ayat.map((a) => [{ start: s.ayat[0].start, end: a.end, label: a.n === 1 ? 'Ayat 1' : `Ayat 1–${a.n}` }])
  return steps.flatMap((block) =>
    Array.from({ length: repeat }, () => block.map((item, i) => ({ ...item, pause: i === block.length - 1 }))).flat(),
  )
}

/** Murajaah: several surahs one after another (the whole surah, or ayah by ayah for short gaps). */
export function buildPlaylist(surahs: Surah[], short: boolean): QueueItem[] {
  return surahs.flatMap((s) => buildQueue(s, { kind: 'full' }, 1, { short }).map((item) => ({ ...item, surah: s })))
}

/** Which part is heard at time t: 0 = opening, n = ayah n (the pause after a part still counts), null = before. */
export function ayatAt(s: Surah, t: number): number | null {
  let found: number | null = s.opening && t >= s.opening.start ? 0 : null
  for (const a of s.ayat) if (t >= a.start) found = a.n
  return found
}
