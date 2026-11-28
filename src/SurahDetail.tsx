import { useState } from 'react'
import { ayatAt, type Surah } from './lib/queue'
import type { Player } from './lib/usePlayer'

type Props = { surah: Surah; player: Player; onBack: () => void }

const REPEATS = [1, 3, 5, 10]

/** One surah: play all / loop, build-up practice, and per-ayah play & loop. */
export function SurahDetail({ surah, player, onBack }: Props) {
  const [repeat, setRepeat] = useState(1)
  const [hideText, setHideText] = useState(false)
  const [revealed, setRevealed] = useState<number[]>([])
  const mine = player.surah?.id === surah.id && player.status !== 'stopped'
  const mode = mine ? player.mode : null

  // Which row to highlight: the ayah being heard.
  let current: number | null = null
  if (mine && mode?.kind === 'ayat') current = mode.n
  else if (mine && mode?.kind === 'opening') current = 0
  else if (mine) current = ayatAt(surah, player.time)

  const isOn = (kind: string, n?: number) => mode?.kind === kind && (n === undefined || (mode.kind === 'ayat' && mode.n === n))
  const toggle = (on: boolean, start: () => void) => (on ? player.stop() : start())

  const row = (n: number, label: string, text: string) => {
    const hidden = hideText && !revealed.includes(n)
    const playingThis = isOn(n === 0 ? 'opening' : 'ayat', n === 0 ? undefined : n)
    return (
      <div key={n} className={`ayat-row ${current === n ? 'now' : ''} ${n === 0 ? 'opening' : ''}`}>
        <div className="ayat-head">
          <span className="ayat-num">{label}</span>
          <div className="ayat-btns">
            <button
              className={`round small ${playingThis && !player.loop ? 'on' : ''}`}
              aria-label={`Putar ${label}`}
              onClick={() =>
                toggle(playingThis && !player.loop, () => player.play(surah, n === 0 ? { kind: 'opening' } : { kind: 'ayat', n }, repeat, false))
              }
            >
              {playingThis && !player.loop ? '⏹' : '▶'}
            </button>
            {n > 0 && (
              <button
                className={`round small ${playingThis && player.loop ? 'on' : ''}`}
                aria-label={`Ulang terus ayat ${n}`}
                onClick={() => toggle(playingThis && player.loop, () => player.play(surah, { kind: 'ayat', n }, 1, true))}
              >
                🔁
              </button>
            )}
          </div>
        </div>
        <p
          className={`arab ${hidden ? 'hidden' : ''}`}
          dir="rtl"
          lang="ar"
          onClick={() => hidden && setRevealed((r) => [...r, n])}
        >
          {text}
          {n > 0 && <span className="end-mark"> ﴿{n.toLocaleString('ar-EG')}﴾</span>}
        </p>
      </div>
    )
  }

  return (
    <main className="page detail">
      <header className="detail-head">
        <button className="round" onClick={onBack} aria-label="Kembali">←</button>
        <div>
          <h1 className="title small">{surah.latin}</h1>
          <span className="meta">{surah.ayat.length} ayat · {surah.level}</span>
        </div>
      </header>

      <div className="controls">
        <button
          className={`pill big ${isOn('full') && !player.loop ? 'on' : ''}`}
          onClick={() => toggle(isOn('full') && !player.loop, () => player.play(surah, { kind: 'full' }, 1, false))}
        >
          {isOn('full') && !player.loop ? '⏹ Berhenti' : '▶ Putar semua'}
        </button>
        <button
          className={`pill big ${isOn('full') && player.loop ? 'on' : ''}`}
          onClick={() => toggle(isOn('full') && player.loop, () => player.play(surah, { kind: 'full' }, 1, true))}
        >
          🔁 Ulang terus
        </button>
        <button
          className={`pill big wide ${isOn('sambung') ? 'on' : ''}`}
          onClick={() => toggle(isOn('sambung'), () => player.play(surah, { kind: 'sambung' }, repeat, false))}
        >
          {isOn('sambung') ? '⏹ Berhenti' : '🧩 Sambung bertahap: 1, 1–2, 1–3 …'}
        </button>
      </div>

      <div className="settings">
        <div className="setting">
          <span>Ulang tiap ayat</span>
          <div className="chips">
            {REPEATS.map((r) => (
              <button key={r} className={`chip ${repeat === r ? 'on' : ''}`} onClick={() => setRepeat(r)}>{r}×</button>
            ))}
          </div>
        </div>
        <div className="setting">
          <button className={`chip ${player.turn ? 'on' : ''}`} onClick={() => player.setTurn(!player.turn)}>
            🗣️ Giliranmu (jeda untuk menirukan)
          </button>
          <button className={`chip ${hideText ? 'on' : ''}`} onClick={() => { setHideText(!hideText); setRevealed([]) }}>
            🙈 Sembunyikan teks
          </button>
        </div>
      </div>

      <div className="ayat-list">
        {surah.opening && row(0, surah.opening.label, surah.opening.text)}
        {surah.ayat.map((a) => row(a.n, `Ayat ${a.n}`, a.text))}
      </div>
    </main>
  )
}
