import { Play } from 'lucide-react'
import { useState } from 'react'
import list from './data/surah-list.json'
import built from './data/surahs.json'
import type { Surah } from './lib/queue'
import { usePlayer } from './lib/usePlayer'
import { PlayerBar } from './PlayerBar'
import { Rosette } from './Rosette'
import { SurahDetail } from './SurahDetail'
import './app.css'

const SURAHS = built as Surah[]
const LEVELS = ['Prioritas', 'Level 1', 'Level 2', 'Level 3']

export default function App() {
  const player = usePlayer()
  const [open, setOpen] = useState<Surah | null>(null)

  if (open) return (
    <>
      <SurahDetail surah={open} info={list.find((s) => s.number === open.number)!} player={player} onBack={() => setOpen(null)} />
      <PlayerBar player={player} onHome={() => setOpen(null)} />
    </>
  )

  return (
    <>
      <main className="page">
        <header className="home-head">
          <p className="eyebrow">Juz 30</p>
          <h1>Hafalan Surat Pendek</h1>
        </header>
        {LEVELS.map((level) => (
          <section key={level} className="level">
            <h2>{level}</h2>
            <div className="surah-list">
              {list.filter((s) => s.level === level).map((s) => {
                const surah = SURAHS.find((x) => x.number === s.number)
                const current = player.surah?.number === s.number && player.status !== 'stopped'
                return (
                  <div key={s.number} className={`surah-row ${current ? 'current' : ''}`}>
                    <button className="surah-open" disabled={!surah} onClick={() => surah && setOpen(surah)}>
                      <Rosette n={list.indexOf(s) + 1} size={38} active={current} />
                      <span className="surah-names">
                        <span className="latin-name">{s.latin}</span>
                        <span className="meta">{s.arti} · {s.ayat} ayat</span>
                      </span>
                      <span className="arabic-name" lang="ar">{s.arabic}</span>
                    </button>
                    {surah && (
                      <button
                        className="icon-btn solid"
                        aria-label={`Putar ${s.latin}`}
                        onClick={() => {
                          // Play and go straight to the surah page, where all the controls are.
                          player.play(surah, { kind: 'full' }, 1, false)
                          setOpen(surah)
                        }}
                      >
                        <Play size={18} fill="currentColor" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        ))}
      </main>
      <PlayerBar player={player} />
    </>
  )
}
