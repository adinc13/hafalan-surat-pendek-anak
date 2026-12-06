import { ListMusic, Play, Square } from 'lucide-react'
import { useState } from 'react'
import list from './data/surah-list.json'
import built from './data/surahs.json'
import { orderSurahs, type Order } from './lib/order'
import type { Surah } from './lib/queue'
import { usePlayer } from './lib/usePlayer'
import { PlayerBar } from './PlayerBar'
import { Rosette } from './Rosette'
import { SurahDetail } from './SurahDetail'
import './app.css'

const SURAHS = built as Surah[]
const LEVELS = ['Prioritas', 'Level 1', 'Level 2', 'Level 3']
const SHORT_LEVEL: Record<string, string> = { 'Level 1': 'L1', 'Level 2': 'L2', 'Level 3': 'L3' }
type Info = (typeof list)[number]

function savedOrder(): Order {
  try {
    return localStorage.getItem('hafalan:urutan') === 'mushaf' ? 'mushaf' : 'level'
  } catch {
    return 'level'
  }
}

export default function App() {
  const player = usePlayer()
  const [open, setOpen] = useState<Surah | null>(null)
  const [order, setOrderState] = useState<Order>(savedOrder)
  const ordered = orderSurahs(list, order)

  function setOrder(o: Order) {
    setOrderState(o)
    try {
      localStorage.setItem('hafalan:urutan', o)
    } catch {
      // storage blocked: the choice lasts until the app is closed
    }
  }

  // Built surahs in the chosen order (optionally one level), for murajaah.
  const inOrder = (level?: string) =>
    ordered.filter((s) => !level || s.level === level).flatMap((s) => SURAHS.filter((x) => x.number === s.number))
  const murajaah = (name: string) => player.mode?.kind === 'murajaah' && player.mode.name === name && player.status !== 'stopped'
  const toggleMurajaah = (name: string, level?: string) =>
    murajaah(name) ? player.stop() : player.playAll(inOrder(level), name, false)

  if (open) return (
    <>
      <SurahDetail surah={open} info={list.find((s) => s.number === open.number)!} player={player} onBack={() => setOpen(null)} />
      <PlayerBar player={player} onHome={() => setOpen(null)} />
    </>
  )

  const row = (s: Info, showLevel: boolean) => {
    const surah = SURAHS.find((x) => x.number === s.number)
    const current = player.surah?.number === s.number && player.status !== 'stopped'
    return (
      <div key={s.number} className={`surah-row ${current ? 'current' : ''}`}>
        <button className="surah-open" disabled={!surah} onClick={() => surah && setOpen(surah)}>
          <Rosette n={ordered.indexOf(s) + 1} size={38} active={current} />
          <span className="surah-names">
            <span className="latin-name">
              {s.latin}
              {showLevel && s.level !== 'Prioritas' && <span className="level-tag">{SHORT_LEVEL[s.level]}</span>}
            </span>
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
  }

  return (
    <>
      <main className="page">
        <header className="home-head">
          <p className="eyebrow">Juz 30</p>
          <h1>Hafalan Surat Pendek</h1>
        </header>

        <div className="order-row">
          <span className="setting-label">Urutan</span>
          <div className="segmented" role="radiogroup" aria-label="Urutan surat">
            <button role="radio" aria-checked={order === 'level'} className={order === 'level' ? 'on' : ''} onClick={() => setOrder('level')}>
              Per level
            </button>
            <button role="radio" aria-checked={order === 'mushaf'} className={order === 'mushaf' ? 'on' : ''} onClick={() => setOrder('mushaf')}>
              Urut mushaf
            </button>
          </div>
        </div>

        <button className={`btn primary murajaah ${murajaah('Semua surat') ? 'on' : ''}`} onClick={() => toggleMurajaah('Semua surat')}>
          {murajaah('Semua surat') ? <Square size={16} fill="currentColor" /> : <ListMusic size={19} />}
          {murajaah('Semua surat') ? 'Berhenti murajaah' : 'Murajaah semua surat'}
          <span className="hint light">{order === 'mushaf' ? 'urut mushaf' : 'per level'}</span>
        </button>

        {order === 'level' ? (
          LEVELS.map((level) => (
            <section key={level} className="level">
              <div className="level-head">
                <h2>{level}</h2>
                <button
                  className={`level-play ${murajaah(level) ? 'on' : ''}`}
                  aria-label={murajaah(level) ? `Berhenti murajaah ${level}` : `Murajaah ${level}`}
                  onClick={() => toggleMurajaah(level, level)}
                >
                  {murajaah(level) ? <Square size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                  {murajaah(level) ? 'Berhenti' : 'Murajaah'}
                </button>
              </div>
              <div className="surah-list">{ordered.filter((s) => s.level === level).map((s) => row(s, false))}</div>
            </section>
          ))
        ) : (
          <section className="level">
            <div className="level-head">
              <h2>Al-Fatihah, lalu An-Nas → Ad-Duha</h2>
            </div>
            <div className="surah-list">{ordered.map((s) => row(s, true))}</div>
          </section>
        )}
      </main>
      <PlayerBar player={player} />
    </>
  )
}
