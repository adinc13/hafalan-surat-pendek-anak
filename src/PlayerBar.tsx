import type { Player } from './lib/usePlayer'

const RATES = [0.5, 0.75, 1, 1.25]

/** Always-visible bar: what is playing, pause/stop, loop and speed. */
export function PlayerBar({ player }: { player: Player }) {
  const { surah, item, status, loop, rate } = player
  const active = status !== 'stopped' && surah
  return (
    <div className="player-bar">
      <div className="now-playing">
        {active ? (
          <>
            <b>{surah.latin}</b>
            <span>{status === 'turn' ? '🗣️ Giliranmu!' : item?.label}</span>
          </>
        ) : (
          <span className="muted">Pilih surat untuk diputar</span>
        )}
      </div>
      {active && (
        <>
          <button
            className="round"
            aria-label={status === 'paused' ? 'Lanjut' : 'Jeda'}
            onClick={() => (status === 'paused' ? player.resume() : player.pause())}
          >
            {status === 'paused' ? '▶' : '⏸'}
          </button>
          <button className="round" aria-label="Berhenti" onClick={player.stop}>⏹</button>
        </>
      )}
      <button className={`round ${loop ? 'on' : ''}`} aria-label="Ulang terus" onClick={() => player.setLoop(!loop)}>🔁</button>
      <button
        className="round rate"
        aria-label="Kecepatan"
        onClick={() => player.setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
      >
        {rate}×
      </button>
    </div>
  )
}
