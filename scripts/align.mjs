// Helpers to map audio parts to ayat without listening:
//  - basmalahDistance: how much a part sounds like the reference basmalah (DTW over band energies)
//  - bestPartition: group consecutive audio parts into N ayat so part lengths follow ayah text lengths
import { execFileSync } from 'node:child_process'

const RATE = 8000
const FRAME = 256 // 32 ms
const BANDS = 16

function pcm(file, start, end) {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(start), '-to', String(end), '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 64 * 1024 * 1024 })
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)
}

function fftMag(x) {
  // iterative radix-2 FFT on a copy; returns magnitudes of the first half
  const n = x.length
  const re = Float64Array.from(x), im = new Float64Array(n)
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) { [re[i], re[j]] = [re[j], re[i]] }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k)
        const ur = re[i + k], ui = im[i + k]
        const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi
        const vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr
        re[i + k] = ur + vr; im[i + k] = ui + vi
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi
      }
    }
  }
  return Array.from({ length: n / 2 }, (_, k) => Math.hypot(re[k], im[k]))
}

/** Frames of log band energies, each frame normalised (so loudness does not matter). */
export function features(file, start, end) {
  const x = pcm(file, start, end)
  const frames = []
  for (let i = 0; i + FRAME <= x.length; i += FRAME / 2) {
    const mag = fftMag(Array.from({ length: FRAME }, (_, k) => x[i + k] * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / FRAME))))
    const bands = Array.from({ length: BANDS }, (_, b) => {
      const lo = Math.floor((b * mag.length) / BANDS), hi = Math.floor(((b + 1) * mag.length) / BANDS)
      let s = 0
      for (let k = lo; k < hi; k++) s += mag[k] ** 2
      return Math.log(s + 1e-9)
    })
    const mean = bands.reduce((a, v) => a + v, 0) / BANDS
    frames.push(bands.map((v) => v - mean))
  }
  return frames
}

/** Length-normalised DTW distance between two feature sequences. */
export function dtw(a, b) {
  const INF = 1e18
  let prev = new Float64Array(b.length + 1).fill(INF)
  prev[0] = 0
  for (let i = 1; i <= a.length; i++) {
    const cur = new Float64Array(b.length + 1).fill(INF)
    for (let j = 1; j <= b.length; j++) {
      let d = 0
      for (let k = 0; k < BANDS; k++) d += (a[i - 1][k] - b[j - 1][k]) ** 2
      cur[j] = Math.sqrt(d) + Math.min(prev[j], cur[j - 1], prev[j - 1])
    }
    prev = cur
  }
  return prev[b.length] / (a.length + b.length)
}

/**
 * Split consecutive parts (durations) into `letters.length` groups, in order, so each group's
 * duration is closest to letters × (overall seconds per letter). Returns groups of 1-based part numbers.
 */
export function bestPartition(durations, letters) {
  const n = durations.length, m = letters.length
  if (n < m) return null
  const rate = durations.reduce((a, v) => a + v, 0) / letters.reduce((a, v) => a + v, 0)
  const cost = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(Infinity))
  const from = Array.from({ length: m + 1 }, () => new Int32Array(n + 1))
  cost[0][0] = 0
  for (let k = 1; k <= m; k++)
    for (let j = k; j <= n; j++)
      for (let i = k - 1; i < j; i++) {
        let dur = 0
        for (let p = i; p < j; p++) dur += durations[p]
        const c = cost[k - 1][i] + ((dur - rate * letters[k - 1]) / (rate * letters[k - 1])) ** 2
        if (c < cost[k][j]) { cost[k][j] = c; from[k][j] = i }
      }
  const groups = []
  for (let k = m, j = n; k > 0; k--) {
    const i = from[k][j]
    groups.unshift(Array.from({ length: j - i }, (_, t) => i + t + 1))
    j = i
  }
  return groups
}

/** Voiced parts of an mp3 (between silences of 0.6 s or more), padded slightly. */
export function silences(file) {
  const r = execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "$0" -af silencedetect=noise=-35dB:d=0.6 -f null - 2>&1`, file], { encoding: 'utf8' })
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }))
  const starts = [...r.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]))
  const ends = [...r.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]))
  // voiced = between silence_end[i] and the next silence_start
  const voiced = []
  let cursor = starts[0] > 0.3 ? 0 : null
  for (let i = 0; i < starts.length; i++) {
    if (cursor !== null && starts[i] - cursor > 0.3) voiced.push([cursor, starts[i]])
    cursor = ends[i] ?? null
  }
  if (cursor !== null && dur - cursor > 0.3) voiced.push([cursor, dur])
  // small padding so the first and last sound are never clipped
  return voiced.map(([s, e]) => ({ start: Math.max(0, +(s - 0.25).toFixed(2)), end: Math.min(dur, +(e + 0.35).toFixed(2)) }))
}


// Letter skeleton for comparing the Kemenag and Uthmani spellings of the same ayah.
// Only spelling conventions are normalised (harakat, waqf marks, small alif, hamza seats,
// dotted/dotless final ya'); any different letter still fails.
export const skeleton = (t) =>
  t.normalize('NFC')
    .replace(/\u0649([\u064B-\u0652]*)\u0655/g, '\u0626$1') // Kemenag: hamza seat = ى + hamza below (harakat may sit between)
    .normalize('NFKD') // splits أ إ آ ؤ ئ into base letter + hamza mark
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D5-\u06ED\u0640\u08D3-\u08FF]/g, '') // marks, keep small alif
    .replace(/\u0670\u0649|\u0649\u0670/g, '\u0649') // ـٰى = ـىٰ (long ā at the end)
    .replace(/[\u0670\u0671]/g, '\u0627') // small alif and alif wasla = alif
    .replace(/[^\u0621-\u064A]/g, '')
    .replace(/\u0627\u0627/g, '\u0627')
    .replace(/\u0644\u0644\u0627\u0647/g, '\u0644\u0644\u0647') // اللّٰه = الله
    .replace(/\u0649/g, '\u064A') // dotless = dotted final ya'
    .replace(/\u0621/g, '') // a lone hamza sits on a seat in the other spelling


// Short vowels per consonant (fatha/kasra/damma, tanween counted as its vowel). Long-vowel
// letters, hamza seats and tatweel are skipped because the two spellings place them differently.
const VOWEL = { 'َ': 'a', 'ً': 'a', 'ِ': 'i', 'ٍ': 'i', 'ُ': 'u', 'ٌ': 'u' }
const NOT_CONSONANT = new Set([...'اويىءأإآؤئٱ'])
function vowelsOf(t) {
  t = t.normalize('NFC').replace(/ى([ً-ْ]*)ٕ/g, 'ئ$1')
  const out = []
  let cur = null
  for (const ch of t) {
    if ((/[ب-ي]/.test(ch) && ch !== 'ـ') || ch === 'ة') {
      if (cur) out.push(cur)
      cur = NOT_CONSONANT.has(ch) ? null : { ch, v: '' }
    } else if (VOWEL[ch] && cur) cur.v = VOWEL[ch]
  }
  if (cur) out.push(cur)
  return out
}

/**
 * Consonants whose short vowel differs between two spellings of an ayah ([] = same).
 * Only compares where both texts mark a vowel (Kemenag writes sukun where Uthmani writes nothing).
 */
export function vowelDifferences(a, b) {
  const x = vowelsOf(a), y = vowelsOf(b)
  if (x.length !== y.length) return [`jumlah konsonan ${x.length} vs ${y.length}`]
  return x.flatMap((c, i) => (c.ch !== y[i].ch ? [`huruf ke-${i + 1} ${c.ch}≠${y[i].ch}`] : c.v && y[i].v && c.v !== y[i].v ? [`${c.ch} ${c.v}≠${y[i].v}`] : []))
}
