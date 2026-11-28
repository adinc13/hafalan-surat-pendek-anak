import { House, Pause, Play, Repeat, Square } from 'lucide-react'
import type { Player } from './lib/usePlayer'

const RATES = [0.5, 0.75, 1, 1.25]

/** Always-visible bar: home (on a surah page), what is playing, pause/stop, loop and speed. */
export function PlayerBar({ player, onHome }: { player: Player; onHome?: () => void }) {
  const { surah, item, status, loop, rate } = player
  const active = status !== 'stopped' && surah
  return (
    <div className="player-bar">
      {onHome && (
        <button className="icon-btn" aria-label="Beranda" onClick={onHome}><House size={19} /></button>
      )}
      <div className="now-playing">
        {active ? (
          <>
            <b>{surah.latin}</b>
            <span className={status === 'turn' ? 'turn' : ''}>{status === 'turn' ? 'Giliranmu — tirukan' : item?.label}</span>
          </>
        ) : (
          <span className="muted">Belum ada yang diputar</span>
        )}
      </div>
      {active && (
        <>
          <button
            className="icon-btn solid"
            aria-label={status === 'paused' ? 'Lanjut' : 'Jeda'}
            onClick={() => (status === 'paused' ? player.resume() : player.pause())}
          >
            {status === 'paused' ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
          </button>
          <button className="icon-btn" aria-label="Berhenti" onClick={player.stop}><Square size={15} fill="currentColor" /></button>
        </>
      )}
      <button className={`icon-btn ${loop ? 'on' : ''}`} aria-label="Ulang terus" aria-pressed={loop} onClick={() => player.setLoop(!loop)}>
        <Repeat size={18} />
      </button>
      <button className="rate" aria-label={`Kecepatan ${rate}×`} onClick={() => player.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}>
        {rate}×
      </button>
    </div>
  )
}
