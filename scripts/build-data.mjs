// Builds src/data/surahs.json + public/audio/*.mp3 from the mp3 folder.
//   node scripts/build-data.mjs <mp3 folder> [surah numbers...]
// Per surah: Arabic text from two sources (must agree letter by letter), ayah times from
// silence detection (must give exactly 1 opening part + N ayat), and a length sanity check.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { bestPartition, dtw, features, silences, skeleton, vowelDifferences } from './align.mjs'
import { SURAHS } from './surahs.mjs'

const [folder, ...only] = process.argv.slice(2)
if (!folder) throw new Error('usage: node scripts/build-data.mjs <mp3 folder> [surah numbers...]')
const OUT = 'src/data/surahs.json'

// Known typos in the Latin source, fixed here on purpose (found by the independent audit).
const LATIN_FIXES = {
  '106:2': ['´lāfihim', 'Īlāfihim'], // U+00B4 instead of Ī
}

// Main text + Latin + Indonesian translation: Kemenag RI (Mushaf Standar Indonesia) via equran.id.
// Check: quran.com (Uthmani). Both must have the same letters in every ayah.
async function fetchText(n) {
  const k = (await (await fetch(`https://equran.id/api/v2/surat/${n}`)).json()).data.ayat
  const q = (await (await fetch(`https://api.quran.com/api/v4/quran/verses/uthmani?chapter_number=${n}`)).json()).verses
  // Letters must match, and every short vowel both texts mark must match too.
  const bad = k
    .map((a, i) => {
      const u = q[i]?.text_uthmani ?? ''
      if (skeleton(a.teksArab) !== skeleton(u)) return `${i + 1} (huruf)`
      const v = vowelDifferences(a.teksArab, u)
      return v.length ? `${i + 1} (harakat: ${v.join(', ')})` : null
    })
    .filter(Boolean)
  if (q.length !== k.length) bad.push(`jumlah ayat ${k.length} vs ${q.length}`)
  const latin = k.map((a, i) => {
    const fix = LATIN_FIXES[`${n}:${i + 1}`]
    const t = a.teksLatin.trim()
    if (fix && !t.includes(fix[0])) throw new Error(`koreksi latin ${n}:${i + 1} tidak cocok lagi — cek sumbernya`)
    return fix ? t.replace(fix[0], fix[1]) : t
  })
  // Latin may only use letters, the transliteration marks and punctuation.
  latin.forEach((t, i) => {
    const odd = t.replace(/[A-Za-zāīūĀĪŪḥḤṣṢḍḌṭṬẓẒżŻṡṠ‘’'\-,.;:!?() ]/g, '')
    if (odd) bad.push(`${i + 1} (latin: karakter aneh «${odd}»)`)
  })
  return { text: k.map((a) => a.teksArab.trim()), latin, translation: k.map((a) => a.teksIndonesia.trim()), bad }
}

// Reference basmalah: Al-Fatihah ayah 1 (4.4–10.41 s), same reciter as every other surah.
const BASMALAH_REF = features(`${folder}/${SURAHS[0].file}`, 4.4, 10.41)

const existing = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : []
const result = [...existing]
let failed = false
for (const s of SURAHS.filter((x) => only.length === 0 || only.includes(String(x.number)))) {
  const src = `${folder}/${s.file}`
  const id = s.latin.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
  const { text, latin, translation, bad } = await fetchText(s.number)
  const times = silences(src)
  const problems = []
  if (text.length !== s.ayat) problems.push(`teks ${text.length} ayat, seharusnya ${s.ayat}`)
  if (bad.length) problems.push(`teks beda antar sumber di ayat ${bad.join(', ')}`)
  // Map of audio parts (1-based). Default: detect whether part 1 is the basmalah (sounds like
  // Al-Fatihah ayah 1), then group the rest into ayat by text length (merges a mid-ayah pause).
  // A surah can override it in surah-list.json (Al-Fatihah: no opening, ayah 7 = parts 7+8).
  let map = s.map
  if (!map) {
    const d1 = dtw(features(src, times[0].start, times[0].end), BASMALAH_REF)
    const d2 = dtw(features(src, times[1].start, times[1].end), BASMALAH_REF)
    const opening = d1 < d2 * 0.8 ? [1] : null
    const rest = times.slice(opening ? 1 : 0)
    const groups = bestPartition(rest.map((t) => t.end - t.start), text.map((t) => skeleton(t).length))
    map = groups && { opening, ayat: groups.map((g) => g.map((p) => p + (opening ? 1 : 0))) }
    if (!map) problems.push(`audio terbagi ${times.length} bagian, kurang dari ${s.ayat} ayat`)
    else console.log(`  basmalah: ${opening ? 'ya' : 'tidak'} (jarak ${d1.toFixed(2)} vs ${d2.toFixed(2)})`)
  }
  const used = map ? [...(map.opening ?? []), ...map.ayat.flat()] : []
  if (map && map.ayat.length !== s.ayat) problems.push(`peta punya ${map.ayat.length} ayat, seharusnya ${s.ayat}`)
  if (map && (used.length !== times.length || used.some((p, i) => p !== i + 1)))
    problems.push(`audio terbagi ${times.length} bagian, peta memakai ${used.length}`)
  const join = (ps) => ({ start: times[ps[0] - 1].start, end: times[ps[ps.length - 1] - 1].end })
  // Each ayah's audio length vs its text length (1 = as expected). Two ayat glued together ≈ 2,
  // half an ayah ≈ 0.5 — anything outside 0.6–1.6 is reported.
  let ratios = []
  if (problems.length === 0) {
    const dur = map.ayat.map((ps) => join(ps).end - join(ps).start)
    const len = text.map((t) => skeleton(t).length)
    const rate = dur.reduce((a, v) => a + v, 0) / len.reduce((a, v) => a + v, 0)
    ratios = dur.map((d, i) => d / (rate * len[i]))
    const odd = ratios.map((r, i) => (r < 0.6 || r > 1.6 ? `${i + 1} (${r.toFixed(2)})` : null)).filter(Boolean)
    if (odd.length) problems.push(`panjang audio janggal di ayat ${odd.join(', ')}`)
  }
  const r = ratios.length ? `${Math.min(...ratios).toFixed(2)}–${Math.max(...ratios).toFixed(2)}` : null
  console.log(`${s.latin}: ${times.length} bagian, rasio ${r ?? '-'} ${problems.length ? '❌ ' + problems.join('; ') : '✅'}`)
  if (problems.length) { failed = true; continue }
  copyFileSync(src, `public/audio/${id}.mp3`)
  const entry = {
    id, number: s.number, latin: s.latin, level: s.level, audio: `audio/${id}.mp3`,
    // The basmalah part is detected (so ayah 1 starts after it) but not offered: it belongs only
    // to Al-Fatihah, where it is ayah 1. Parent's choice.
    opening: null,
    ayat: text.map((t, i) => ({ n: i + 1, text: t, latin: latin[i], translation: translation[i], ...join(map.ayat[i]) })),
  }
  const at = result.findIndex((x) => x.number === s.number)
  if (at >= 0) result[at] = entry; else result.push(entry)
}
result.sort((a, b) => SURAHS.findIndex((x) => x.number === a.number) - SURAHS.findIndex((x) => x.number === b.number))
writeFileSync(OUT, JSON.stringify(result, null, 1) + '\n')
if (failed) process.exit(1)
