import { ArrowLeft, Eye, EyeOff, Layers, Mic, Play, Repeat, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ayatAt, type Surah } from './lib/queue'
import type { Player } from './lib/usePlayer'
import { Rosette } from './Rosette'

type Props = { surah: Surah; info: { arabic: string; arti: string; level: string }; player: Player; onBack: () => void }

const REPEATS = [1, 3, 5, 10]

/** One surah: play all / loop, build-up practice, and per-ayah play & loop. */
export function SurahDetail({ surah, info, player, onBack }: Props) {
  const [repeat, setRepeat] = useState(1)
  const [hideText, setHideText] = useState(false)
  const [revealed, setRevealed] = useState<number[]>([])
  const mine = player.surah?.id === surah.id && player.status !== 'stopped'
  const mode = mine ? player.mode : null
  const rows = useRef<Record<number, HTMLDivElement | null>>({})

  // Which row to highlight: the ayah being heard.
  let current: number | null = null
  if (mine && mode?.kind === 'ayat') current = mode.n
  else if (mine && mode?.kind === 'opening') current = 0
  else if (mine) current = ayatAt(surah, player.time)

  // Load the mp3 as soon as the page opens, so the first tap plays at once (and iOS allows it).
  useEffect(() => player.load(surah), [surah.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Bring the ayah being heard into view when it changes (not on every repeat of the same ayah).
  useEffect(() => {
    if (current !== null && player.status !== 'stopped') rows.current[current]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [current]) // eslint-disable-line react-hooks/exhaustive-deps

  const isOn = (kind: string, n?: number) => mode?.kind === kind && (n === undefined || (mode.kind === 'ayat' && mode.n === n))
  // A quick double tap by a child should not stop what the first tap just started.
  const toggle = (on: boolean, start: () => void) => {
    if (!on) start()
    else if (!player.justStarted()) player.stop()
  }

  const fullOn = isOn('full') && !player.loop
  const fullLoopOn = isOn('full') && player.loop

  const row = (n: number, text: string, latin: string, translation: string) => {
    const hidden = hideText && !revealed.includes(n)
    const playing = isOn('ayat', n) && !player.loop
    const looping = isOn('ayat', n) && player.loop
    const reveal = () => hidden && setRevealed((r) => [...r, n])
    return (
      <div key={n} ref={(el) => { rows.current[n] = el }} className={`ayah ${current === n ? 'now' : ''}`}>
        <div className="ayah-bar">
          <Rosette n={n} size={34} active={current === n} />
          <div className="ayah-actions">
            <button
              className={`icon-btn ${playing ? 'on' : ''}`}
              aria-label={playing ? `Berhenti ayat ${n}` : `Putar ayat ${n}`}
              onClick={() => toggle(playing, () => player.play(surah, { kind: 'ayat', n }, repeat, false))}
            >
              {playing ? <Square size={16} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            </button>
            <button
              className={`icon-btn ${looping ? 'on' : ''}`}
              aria-label={`Ulang terus ayat ${n}`}
              onClick={() => toggle(looping, () => player.play(surah, { kind: 'ayat', n }, 1, true))}
            >
              <Repeat size={17} />
            </button>
          </div>
        </div>
        <p className={`arab ${hidden ? 'hidden' : ''}`} dir="rtl" lang="ar" onClick={reveal}>{text}</p>
        <p className={`latin ${hidden ? 'hidden' : ''}`} onClick={reveal}>{latin}</p>
        <p className={`translation ${hidden ? 'hidden' : ''}`} onClick={reveal}>{translation}</p>
      </div>
    )
  }

  return (
    <main className="page detail">
      <header className="detail-head">
        <button className="icon-btn ghost" onClick={onBack} aria-label="Kembali"><ArrowLeft size={22} /></button>
        <div className="detail-title">
          <h1>{surah.latin}</h1>
          <p className="meta">{info.arti} · {surah.ayat.length} ayat · {info.level}</p>
        </div>
        <span className="arabic-name big" lang="ar">{info.arabic}</span>
      </header>

      <section className="panel">
        <div className="main-actions">
          <button
            className={`btn primary ${fullOn ? 'on' : ''}`}
            onClick={() => toggle(fullOn, () => player.play(surah, { kind: 'full' }, repeat, false))}
          >
            {fullOn ? <Square size={16} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
            {fullOn ? 'Berhenti' : 'Putar semua'}
          </button>
          <button
            className={`btn ${fullLoopOn ? 'on' : ''}`}
            aria-pressed={fullLoopOn}
            onClick={() => toggle(fullLoopOn, () => player.play(surah, { kind: 'full' }, repeat, true))}
          >
            <Repeat size={18} /> Ulang terus
          </button>
        </div>
        <button
          className={`btn wide ${isOn('sambung') ? 'on' : ''}`}
          aria-pressed={isOn('sambung')}
          onClick={() => toggle(isOn('sambung'), () => player.play(surah, { kind: 'sambung' }, repeat, false))}
        >
          <Layers size={18} /> {isOn('sambung') ? 'Berhenti' : 'Sambung bertahap'}
          <span className="hint">1 → 1–2 → 1–3 …</span>
        </button>

        <div className="setting-row">
          <span className="setting-label">Ulang tiap ayat</span>
          <div className="segmented" role="radiogroup" aria-label="Ulang tiap ayat">
            {REPEATS.map((r) => (
              <button key={r} role="radio" aria-checked={repeat === r} className={repeat === r ? 'on' : ''} onClick={() => setRepeat(r)}>
                {r}×
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <span className="setting-label">Jeda antar ayat</span>
          <div className="segmented" role="radiogroup" aria-label="Jeda antar ayat">
            <button role="radio" aria-checked={player.short} className={player.short ? 'on' : ''} onClick={() => player.setShort(true)}>
              Pendek
            </button>
            <button role="radio" aria-checked={!player.short} className={!player.short ? 'on' : ''} onClick={() => player.setShort(false)}>
              Asli 2 dtk
            </button>
          </div>
        </div>
        <button className="switch-row" role="switch" aria-checked={player.turn} onClick={() => player.setTurn(!player.turn)}>
          <Mic size={18} className="switch-icon" />
          <span className="switch-text">
            Giliranmu
            <small>Jeda setelah tiap ayat untuk menirukan</small>
          </span>
          <span className={`switch ${player.turn ? 'on' : ''}`} />
        </button>
        <button className="switch-row" role="switch" aria-checked={hideText} onClick={() => { setHideText(!hideText); setRevealed([]) }}>
          {hideText ? <EyeOff size={18} className="switch-icon" /> : <Eye size={18} className="switch-icon" />}
          <span className="switch-text">
            Sembunyikan teks
            <small>Ketuk ayat untuk membuka</small>
          </span>
          <span className={`switch ${hideText ? 'on' : ''}`} />
        </button>
      </section>

      <div className="ayah-list">
        {surah.ayat.map((a) => row(a.n, a.text, a.latin, a.translation))}
      </div>

      <p className="source">
        Teks Arab, latin &amp; terjemahan: Kemenag RI (Mushaf Standar Indonesia), dicocokkan huruf dan harakat dengan quran.com.{' '}
        <a href={`https://quran.kemenag.go.id/quran/per-ayat/surah/${surah.number}`} target="_blank" rel="noreferrer">
          Cek di quran.kemenag.go.id
        </a>
      </p>
    </main>
  )
}
