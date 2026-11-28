// Order and levels from lembar I3 live in src/data/surah-list.json (shared with the app).
import { readFileSync } from 'node:fs'
export const SURAHS = JSON.parse(readFileSync(new URL('../src/data/surah-list.json', import.meta.url), 'utf8'))
