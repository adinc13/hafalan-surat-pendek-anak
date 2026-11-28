import { describe, expect, it } from 'vitest'
import surahs from '../data/surahs.json'
import { ayatAt, buildQueue, type Surah } from './queue'

const fatihah = surahs[0] as Surah

describe('buildQueue', () => {
  it('plays the whole surah, opening included, as one part', () => {
    expect(buildQueue(fatihah, { kind: 'full' }, 1)).toEqual([{ start: 4.4, end: 67.94, label: 'Semua' }])
  })
  it('plays one ayah N times', () => {
    const q = buildQueue(fatihah, { kind: 'ayat', n: 3 }, 3)
    expect(q).toHaveLength(3)
    expect(q[0]).toEqual({ start: 27.13, end: 32.27, label: 'Ayat 3' })
  })
  it('builds up 1, 1–2, 1–3 … for sambung', () => {
    const q = buildQueue(fatihah, { kind: 'sambung' }, 1)
    expect(q).toHaveLength(7)
    expect(q[0]).toEqual({ start: 12.01, end: 18.78, label: 'Ayat 1' })
    expect(q[2]).toEqual({ start: 12.01, end: 32.27, label: 'Ayat 1–3' })
    expect(q[6].end).toBe(67.94)
  })
  it('repeats every sambung step N times', () => {
    expect(buildQueue(fatihah, { kind: 'sambung' }, 2)).toHaveLength(14)
  })
  it('can play the opening part alone', () => {
    expect(buildQueue(fatihah, { kind: 'opening' }, 1)).toEqual([{ start: 4.4, end: 10.41, label: "Ta'awudz" }])
  })
})

describe('ayatAt', () => {
  it('finds the ayah being heard, including the pause after it', () => {
    expect(ayatAt(fatihah, 5)).toBe(0) // opening
    expect(ayatAt(fatihah, 13)).toBe(1)
    expect(ayatAt(fatihah, 19.5)).toBe(1) // pause after ayah 1
    expect(ayatAt(fatihah, 60)).toBe(7)
    expect(ayatAt(fatihah, 1)).toBeNull()
  })
})
