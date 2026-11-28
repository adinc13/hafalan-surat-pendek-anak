import { describe, expect, it } from 'vitest'
import { bestPartition, skeleton, vowelDifferences } from './align.mjs'

describe('skeleton (Kemenag vs Uthmani spelling)', () => {
  const same = [
    ['اِهْدِنَا الصِّرَاطَ الْمُسْتَقِيْمَۙ', 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ'], // full alif vs small alif
    ['بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ', 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ'], // اللّٰه
    ['وَلَلْاٰخِرَةُ خَيْرٌ لَّكَ مِنَ الْاُوْلٰىۗ', 'وَلَلْـَٔاخِرَةُ خَيْرٌ لَّكَ مِنَ ٱلْأُولَىٰ'], // ـٰى vs ـىٰ
    ['تَنَزَّلُ الْمَلٰۤىِٕكَةُ وَالرُّوْحُ فِيْهَا بِاِذْنِ رَبِّهِمْۚ مِنْ كُلِّ اَمْرٍۛ', 'تَنَزَّلُ ٱلْمَلَـٰٓئِكَةُ وَٱلرُّوحُ فِيهَا بِإِذْنِ رَبِّهِم مِّن كُلِّ أَمْرٍ'], // hamza seat
    ['اِنَّ الْاِنْسَانَ لَفِيْ خُسْرٍۙ', 'إِنَّ ٱلْإِنسَـٰنَ لَفِى خُسْرٍ'], // dotted vs dotless ya'
  ]
  it.each(same)('treats two spellings of the same ayah as equal (%s)', (k, u) => {
    expect(skeleton(k)).toBe(skeleton(u))
  })
  it('still catches a different letter', () => {
    expect(skeleton('قُلْ هُوَ اللّٰهُ اَحَدٌۚ')).not.toBe(skeleton('قُلْ هُوَ ٱللَّهُ أَحَدٌ وَ'))
    expect(skeleton('رَبِّ الْعٰلَمِيْنَ')).not.toBe(skeleton('رَبِّ ٱلْعَـٰلَمُونَ'))
  })
})

describe('bestPartition', () => {
  it('keeps one part per ayah when the counts match', () => {
    expect(bestPartition([5, 6, 4], [20, 24, 16])).toEqual([[1], [2], [3]])
  })
  it('joins the two halves of a long ayah (An-Nasr ayah 3)', () => {
    expect(bestPartition([6, 8.8, 5.6, 5.6], [20, 32, 30])).toEqual([[1], [2], [3, 4]])
  })
  it('gives up when there are fewer parts than ayat', () => {
    expect(bestPartition([6, 6], [10, 10, 10])).toBeNull()
  })
})

describe('vowelDifferences', () => {
  it('accepts the same ayah in Kemenag and Uthmani spelling', () => {
    expect(vowelDifferences('صِرَاطَ الَّذِيْنَ اَنْعَمْتَ عَلَيْهِمْ', 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ')).toEqual([])
    expect(vowelDifferences('وَالْعٰدِيٰتِ ضَبْحًاۙ', 'وَٱلْعَـٰدِيَـٰتِ ضَبْحًا')).toEqual([])
  })
  it('catches one changed vowel', () => {
    expect(vowelDifferences('اَنْعَمْتَ', 'أَنْعَمْتُ')).toEqual(['ت a≠u'])
  })
})
