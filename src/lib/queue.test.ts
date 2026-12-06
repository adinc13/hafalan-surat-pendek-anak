import { describe, expect, it } from 'vitest'
import surahs from '../data/surahs.json'
import { ayatAt, buildPlaylist, buildQueue, type Surah } from './queue'

const fatihah = surahs[0] as Surah

describe('buildQueue', () => {
  it('plays the whole surah as one part', () => {
    expect(buildQueue(fatihah, { kind: 'full' }, 1)).toEqual([{ start: 4.4, end: 67.94, label: 'Semua', pause: true }])
  })
  it('has no opening for Al-Fatihah (the basmalah is ayah 1) and joins the two halves of ayah 7', () => {
    expect(fatihah.opening).toBeNull()
    expect(fatihah.ayat[0]).toMatchObject({ n: 1, start: 4.4, end: 10.41 })
    expect(fatihah.ayat[6]).toMatchObject({ n: 7, start: 49.48, end: 67.94 })
  })
  it('plays the whole surah ayah by ayah, each N times, when asked', () => {
    const q = buildQueue(fatihah, { kind: 'full' }, 3, { byAyah: true })
    expect(q).toHaveLength(21)
    expect(q.slice(0, 4).map((x) => x.label)).toEqual(['Ayat 1', 'Ayat 1', 'Ayat 1', 'Ayat 2'])
    expect(q[0]).toEqual({ start: 4.4, end: 10.41, label: 'Ayat 1', pause: true })
  })
  it('plays ayah by ayah once each for the "your turn" gap', () => {
    expect(buildQueue(fatihah, { kind: 'full' }, 1, { byAyah: true })).toHaveLength(7)
  })
  it('plays one ayah N times', () => {
    const q = buildQueue(fatihah, { kind: 'ayat', n: 3 }, 3)
    expect(q).toHaveLength(3)
    expect(q[0]).toEqual({ start: 20.3, end: 25.41, label: 'Ayat 3', pause: true })
  })
  it('builds up 1, 1–2, 1–3 … for sambung', () => {
    const q = buildQueue(fatihah, { kind: 'sambung' }, 1)
    expect(q).toHaveLength(7)
    expect(q[0]).toEqual({ start: 4.4, end: 10.41, label: 'Ayat 1', pause: true })
    expect(q[2]).toEqual({ start: 4.4, end: 25.41, label: 'Ayat 1–3', pause: true })
    expect(q[6].end).toBe(67.94)
  })
  it('repeats every sambung step N times', () => {
    expect(buildQueue(fatihah, { kind: 'sambung' }, 2)).toHaveLength(14)
  })
  it('can play an opening part alone when a surah has one', () => {
    const withOpening = { ...fatihah, opening: { label: 'Basmalah', text: '', latin: '', start: 1, end: 3 } }
    expect(buildQueue(withOpening, { kind: 'opening' }, 1)).toEqual([{ start: 1, end: 3, label: 'Basmalah', pause: true }])
    expect(buildQueue(withOpening, { kind: 'full' }, 1)[0].start).toBe(1)
  })
})

describe('short gaps between ayat', () => {
  it('plays "all" ayah by ayah so the long silences are skipped', () => {
    const q = buildQueue(fatihah, { kind: 'full' }, 1, { short: true })
    expect(q.map((x) => x.label)).toEqual(['Ayat 1', 'Ayat 2', 'Ayat 3', 'Ayat 4', 'Ayat 5', 'Ayat 6', 'Ayat 7'])
  })
  it('plays each sambung step as separate ayat, with the "your turn" gap only after the step', () => {
    const q = buildQueue(fatihah, { kind: 'sambung' }, 1, { short: true })
    expect(q.slice(0, 6).map((x) => `${x.label}${x.pause ? '|' : ''}`)).toEqual(['Ayat 1|', 'Ayat 1', 'Ayat 2|', 'Ayat 1', 'Ayat 2', 'Ayat 3|'])
    expect(q).toHaveLength(28) // 1+2+…+7
  })
  it('repeats a whole sambung step N times', () => {
    const q = buildQueue(fatihah, { kind: 'sambung' }, 2, { short: true })
    expect(q.slice(0, 6).map((x) => x.label)).toEqual(['Ayat 1', 'Ayat 1', 'Ayat 1', 'Ayat 2', 'Ayat 1', 'Ayat 2'])
  })
  it('keeps the recording as it is when short gaps are off', () => {
    expect(buildQueue(fatihah, { kind: 'full' }, 1)).toHaveLength(1)
  })
})

describe('ayatAt', () => {
  it('finds the ayah being heard, including the pause after it', () => {
    expect(ayatAt(fatihah, 5)).toBe(1)
    expect(ayatAt(fatihah, 11)).toBe(1) // pause after ayah 1
    expect(ayatAt(fatihah, 13)).toBe(2)
    expect(ayatAt(fatihah, 52)).toBe(7) // first half of ayah 7
    expect(ayatAt(fatihah, 60)).toBe(7) // second half
    expect(ayatAt(fatihah, 1)).toBeNull()
  })
})

describe('buildPlaylist (murajaah)', () => {
  const all = surahs as Surah[]
  it('plays the surahs in the given order, whole surah per item when gaps are as recorded', () => {
    const q = buildPlaylist(all.slice(0, 3), false)
    expect(q.map((x) => x.surah?.latin)).toEqual(['Al-Fatihah', 'Al-Kautsar', "Al-'Asr"])
    expect(q[1]).toMatchObject({ start: all[1].ayat[0].start, end: all[1].ayat[2].end, label: 'Semua' })
  })
  it('plays ayah by ayah with short gaps', () => {
    const q = buildPlaylist(all.slice(0, 2), true)
    expect(q).toHaveLength(7 + 3)
    expect(q[7]).toMatchObject({ label: 'Ayat 1', surah: { latin: 'Al-Kautsar' } })
  })
})
