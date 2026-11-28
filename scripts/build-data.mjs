// Builds src/data/surahs.json + public/audio/*.mp3 from the mp3 folder.
//   node scripts/build-data.mjs <mp3 folder> [surah numbers...]
// Per surah: Arabic text from two sources (must agree letter by letter), ayah times from
// silence detection (must give exactly 1 opening part + N ayat), and a length sanity check.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { SURAHS } from './surahs.mjs'

const [folder, ...only] = process.argv.slice(2)
if (!folder) throw new Error('usage: node scripts/build-data.mjs <mp3 folder> [surah numbers...]')
const OUT = 'src/data/surahs.json'

// Letter skeleton for comparing two spellings of the same ayah: drops harakat and waqf marks,
// treats the Uthmani small alif and alif wasla as alif, and "اللّٰه" (Kemenag) as "الله".
const skeleton = (t) =>
  t.normalize('NFKD')
    .replace(/\u0670/g, '\u0627')
    .replace(/\u0671/g, '\u0627')
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D5-\u06ED\u0640\u08D3-\u08FF]/g, '')
    .replace(/[^\u0621-\u064A]/g, '')
    .replace(/اا/g, 'ا')
    .replace(/للاه/g, 'لله')

// Main text + Latin: Kemenag RI (Mushaf Standar Indonesia) via equran.id.
// Check: quran.com (Uthmani). Both must have the same letters in every ayah.
async function fetchText(n) {
  const k = (await (await fetch(`https://equran.id/api/v2/surat/${n}`)).json()).data.ayat
  const q = (await (await fetch(`https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=${n}`)).json()).verses
  const bad = k.map((a, i) => (skeleton(a.teksArab) === skeleton(q[i]?.text_uthmani ?? '') ? null : i + 1)).filter(Boolean)
  if (q.length !== k.length) bad.push(`jumlah ayat ${k.length} vs ${q.length}`)
  return { text: k.map((a) => a.teksArab.trim()), latin: k.map((a) => a.teksLatin.trim()), bad }
}

function silences(file) {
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

function pearson(x, y) {
  const m = (v) => v.reduce((a, b) => a + b, 0) / v.length
  const mx = m(x), my = m(y)
  const num = x.reduce((s, xi, i) => s + (xi - mx) * (y[i] - my), 0)
  const den = Math.sqrt(x.reduce((s, xi) => s + (xi - mx) ** 2, 0) * y.reduce((s, yi) => s + (yi - my) ** 2, 0))
  return den ? num / den : 1
}

const existing = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : []
const result = [...existing]
let failed = false
for (const s of SURAHS.filter((x) => only.length === 0 || only.includes(String(x.number)))) {
  const src = `${folder}/${s.file}`
  const id = s.latin.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
  const { text, latin, bad } = await fetchText(s.number)
  const times = silences(src)
  const problems = []
  if (text.length !== s.ayat) problems.push(`teks ${text.length} ayat, seharusnya ${s.ayat}`)
  if (bad.length) problems.push(`teks beda antar sumber di ayat ${bad.join(', ')}`)
  // Map of audio parts (1-based): default = part 1 is the opening, then one part per ayah.
  // A surah can override it in surah-list.json, e.g. Al-Fatihah: no opening, ayah 7 = parts 7+8.
  const map = s.map ?? { opening: [1], ayat: Array.from({ length: s.ayat }, (_, i) => [i + 2]) }
  const used = [...(map.opening ?? []), ...map.ayat.flat()]
  if (map.ayat.length !== s.ayat) problems.push(`peta punya ${map.ayat.length} ayat, seharusnya ${s.ayat}`)
  if (used.length !== times.length || used.some((p, i) => p !== i + 1))
    problems.push(`audio terbagi ${times.length} bagian, peta memakai ${used.length}`)
  const join = (ps) => ({ start: times[ps[0] - 1].start, end: times[ps[ps.length - 1] - 1].end })
  const r = problems.length === 0 && s.ayat >= 3
    ? pearson(map.ayat.map((ps) => join(ps).end - join(ps).start), text.map((t) => skeleton(t).length))
    : null
  if (r !== null && r < 0.6) problems.push(`panjang audio tidak sejalan dengan panjang ayat (r=${r.toFixed(2)})`)
  console.log(`${s.latin}: ${times.length} bagian, r=${r?.toFixed(2) ?? '-'} ${problems.length ? '❌ ' + problems.join('; ') : '✅'}`)
  if (problems.length) { failed = true; continue }
  copyFileSync(src, `public/audio/${id}.mp3`)
  const entry = {
    id, number: s.number, latin: s.latin, level: s.level, audio: `audio/${id}.mp3`,
    opening: map.opening
      ? { label: 'Basmalah', text: (await fetchText(1)).text[0], latin: (await fetchText(1)).latin[0], ...join(map.opening) }
      : null,
    ayat: text.map((t, i) => ({ n: i + 1, text: t, latin: latin[i], ...join(map.ayat[i]) })),
  }
  const at = result.findIndex((x) => x.number === s.number)
  if (at >= 0) result[at] = entry; else result.push(entry)
}
result.sort((a, b) => SURAHS.findIndex((x) => x.number === a.number) - SURAHS.findIndex((x) => x.number === b.number))
writeFileSync(OUT, JSON.stringify(result, null, 1) + '\n')
if (failed) process.exit(1)
