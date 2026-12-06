import { describe, expect, it } from 'vitest'
import list from '../data/surah-list.json'
import { orderSurahs } from './order'

describe('orderSurahs', () => {
  it('keeps the lembar I3 order by level', () => {
    expect(orderSurahs(list, 'level').map((s) => s.latin).slice(0, 3)).toEqual(['Al-Fatihah', 'Al-Kautsar', "Al-'Asr"])
  })
  it('puts Al-Fatihah first, then the rest backwards from the end of the mushaf', () => {
    const o = orderSurahs(list, 'mushaf')
    expect(o.map((s) => s.number)).toEqual([1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 101, 100, 99, 97, 95, 94, 93])
    expect(o).toHaveLength(list.length)
  })
})
