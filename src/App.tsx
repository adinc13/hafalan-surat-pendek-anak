import { useState } from 'react'
import list from './data/surah-list.json'
import built from './data/surahs.json'
import type { Surah } from './lib/queue'
import { usePlayer } from './lib/usePlayer'
import { PlayerBar } from './PlayerBar'
import { SurahDetail } from './SurahDetail'
import './app.css'

const SURAHS = built as Surah[]
const LEVELS = ['Prioritas', 'Level 1', 'Level 2', 'Level 3']

export default function App() {
  const player = usePlayer()
  const [open, setOpen] = useState<Surah | null>(null)

  if (open) return (
    <>
      <SurahDetail surah={open} player={player} onBack={() => setOpen(null)} />
      <PlayerBar player={player} />
    </>
  )

  return (
    <>
      <main className="page">
        <h1 className="title">Hafalan Surat Pendek</h1>
        {LEVELS.map((level) => (
          <section key={level}>
            <h2 className="level">{level}</h2>
            {list.filter((s) => s.level === level).map((s) => {
              const surah = SURAHS.find((x) => x.number === s.number)
              return (
                <div key={s.number} className={`surah-card ${surah ? '' : 'soon'}`}>
                  <button className="surah-open" disabled={!surah} onClick={() => surah && setOpen(surah)}>
                    <span className="num">{list.indexOf(s) + 1}</span>
                    <span className="name">{s.latin}</span>
                    <span className="meta">{surah ? `${s.ayat} ayat` : 'segera'}</span>
                  </button>
                  {surah && (
                    <button
                      className="round"
                      aria-label={`Putar ${s.latin}`}
                      onClick={() => {
                        // Play and go straight to the surah page, where all the controls are.
                        player.play(surah, { kind: 'full' }, 1, false)
                        setOpen(surah)
                      }}
                    >
                      ▶
                    </button>
                  )}
                </div>
              )
            })}
          </section>
        ))}
      </main>
      <PlayerBar player={player} />
    </>
  )
}
