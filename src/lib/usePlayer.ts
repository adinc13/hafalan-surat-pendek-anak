import { useEffect, useRef, useState } from 'react'
import { buildPlaylist, buildQueue, type Mode, type QueueItem, type Surah } from './queue'

export type Status = 'stopped' | 'playing' | 'paused' | 'turn'

/**
 * One <audio> for the whole app. Plays a queue of time ranges from the surah mp3,
 * optionally looping, with an optional silent "your turn" gap after each range.
 *
 * Phones: range ends are checked on every animation frame (precise, screen on) and on the
 * audio's own timeupdate/ended events (still fire when the screen is off), and the screen
 * is kept awake while playing so loops and "your turn" gaps keep going.
 */
export function usePlayer() {
  const [audio] = useState(() => new Audio())
  const [surah, setSurah] = useState<Surah | null>(null)
  const [mode, setMode] = useState<Mode | null>(null)
  const [item, setItem] = useState<QueueItem | null>(null)
  const [status, setStatusState] = useState<Status>('stopped')
  const [time, setTime] = useState(0)
  const [loop, setLoopState] = useState(false)
  const [rate, setRateState] = useState(1)
  const [turn, setTurnState] = useState(false)
  // Short gaps between ayat (default) or the recording's own ~2 s silences. Remembered on this device.
  const [short, setShortState] = useState(() => {
    try {
      return localStorage.getItem('hafalan:gap') !== 'asli'
    } catch {
      return true
    }
  })
  // Live values for event handlers and timers (React state would be stale there).
  const rt = useRef({
    queue: [] as QueueItem[], index: 0, loop: false, turn: false, short: true, status: 'stopped' as Status,
    gen: 0, timer: 0, raf: 0, finished: false, lastTime: 0, startedAt: 0,
    wake: null as WakeLockSentinel | null,
  })

  function setStatus(s: Status) {
    rt.current.status = s
    setStatusState(s)
    void keepAwake(s === 'playing' || s === 'turn')
  }

  async function keepAwake(on: boolean) {
    try {
      if (on && !rt.current.wake && 'wakeLock' in navigator) rt.current.wake = await navigator.wakeLock.request('screen')
      if (!on && rt.current.wake) {
        await rt.current.wake.release()
        rt.current.wake = null
      }
    } catch {
      // Wake lock refused (battery saver, old browser): playback still works with the screen on.
    }
  }

  function stopLoop() {
    cancelAnimationFrame(rt.current.raf)
    clearTimeout(rt.current.timer)
  }

  /** Called by the frame loop and by timeupdate: stop at the end of the current range. */
  function check() {
    const q = rt.current.queue[rt.current.index]
    if (!q || rt.current.status !== 'playing' || rt.current.finished) return
    const now = performance.now()
    if (now - rt.current.lastTime > 200) {
      rt.current.lastTime = now
      setTime(audio.currentTime) // enough for the highlight; avoids re-rendering 60× a second
    }
    if (audio.currentTime >= q.end) finishItem()
  }

  function frame() {
    check()
    if (rt.current.status === 'playing') rt.current.raf = requestAnimationFrame(frame)
  }

  function finishItem() {
    rt.current.finished = true
    stopLoop()
    audio.pause()
    const q = rt.current.queue[rt.current.index]
    if (rt.current.turn && q?.pause) {
      // Silence about as long as the part, so the child can repeat it.
      setStatus('turn')
      const gen = rt.current.gen
      rt.current.timer = window.setTimeout(() => gen === rt.current.gen && next(), ((q.end - q.start) / audio.playbackRate) * 1000 + 700)
    } else next()
  }

  function next() {
    rt.current.index++
    if (rt.current.index >= rt.current.queue.length) {
      if (!rt.current.loop) return stop()
      rt.current.index = 0
    }
    start(false)
  }

  /**
   * Start the current range. `inGesture` = called straight from a tap: play() must be called
   * synchronously then, or iOS refuses it; if the file is not loaded yet it starts muted and
   * jumps to the range as soon as the length is known.
   */
  function start(inGesture: boolean) {
    const q = rt.current.queue[rt.current.index]
    const gen = ++rt.current.gen
    rt.current.finished = false
    stopLoop()
    // Murajaah: the next item may belong to another surah — switch the mp3 first.
    if (q.surah && !audio.src.endsWith(q.surah.audio)) load(q.surah)
    if (q.surah) setSurah(q.surah)
    setItem(q)
    setTime(q.start)
    setStatus('playing')
    const begin = () => {
      if (gen !== rt.current.gen) return
      audio.currentTime = q.start
      audio.muted = false
      rt.current.raf = requestAnimationFrame(frame)
    }
    const fail = () => {
      if (gen !== rt.current.gen) return
      stopLoop()
      setStatus('paused')
    }
    if (audio.readyState >= 1) {
      audio.currentTime = q.start
      audio.play().then(begin, fail)
    } else {
      audio.muted = true
      if (inGesture) audio.play().catch(fail)
      audio.addEventListener('loadedmetadata', () => {
        if (gen !== rt.current.gen) return
        audio.currentTime = q.start
        audio.play().then(begin, fail)
      }, { once: true })
    }
  }

  /** Load a surah's mp3 ahead of time (when its page opens) so the first tap starts at once. */
  function load(s: Surah) {
    const src = `${import.meta.env.BASE_URL}${s.audio}`
    if (!audio.src.endsWith(s.audio)) {
      audio.src = src
      audio.preload = 'auto'
      audio.preservesPitch = true
      audio.playbackRate = rate
    }
  }

  function play(s: Surah, m: Mode, repeat: number, loopIt: boolean) {
    if (surah?.id !== s.id || !audio.src.endsWith(s.audio)) load(s)
    audio.playbackRate = rate
    setSurah(s)
    setMode(m)
    rt.current.short = short
    rt.current.queue = buildQueue(s, m, repeat, { byAyah: rt.current.turn, short })
    rt.current.index = 0
    rt.current.startedAt = Date.now()
    setLoop(loopIt)
    start(true)
  }

  /** Murajaah: play several surahs in order, starting from a tap. */
  function playAll(list: Surah[], name: string, loopIt: boolean) {
    load(list[0])
    audio.playbackRate = rate
    setMode({ kind: 'murajaah', name })
    rt.current.short = short
    rt.current.queue = buildPlaylist(list, short)
    rt.current.index = 0
    rt.current.startedAt = Date.now()
    setLoop(loopIt)
    start(true)
  }

  function pause() {
    const wasTurn = rt.current.status === 'turn'
    stopLoop()
    rt.current.gen++
    audio.pause()
    rt.current.finished = wasTurn // paused in the gap: resuming goes on to the next part
    setStatus('paused')
  }

  function resume() {
    if (rt.current.status !== 'paused') return
    if (rt.current.finished) return next()
    const gen = ++rt.current.gen
    stopLoop()
    setStatus('playing')
    audio.play().then(
      () => gen === rt.current.gen && (rt.current.raf = requestAnimationFrame(frame)),
      () => gen === rt.current.gen && setStatus('paused'),
    )
  }

  function stop() {
    stopLoop()
    rt.current.gen++
    audio.pause()
    setStatus('stopped')
    setItem(null)
    setMode(null)
    setLoop(false)
  }

  /** True right after a part was started: a quick second tap should not stop it again. */
  function justStarted() {
    return Date.now() - rt.current.startedAt < 600
  }

  function setLoop(v: boolean) {
    rt.current.loop = v
    setLoopState(v)
  }
  function setTurn(v: boolean) {
    rt.current.turn = v
    setTurnState(v)
  }
  function setShort(v: boolean) {
    setShortState(v)
    try {
      localStorage.setItem('hafalan:gap', v ? 'pendek' : 'asli')
    } catch {
      // storage blocked: the choice lasts until the app is closed
    }
  }
  function setRate(v: number) {
    audio.playbackRate = v
    setRateState(v)
  }

  useEffect(() => {
    const onTime = () => check()
    const onEnded = () => rt.current.status === 'playing' && !rt.current.finished && finishItem()
    // Paused from outside (lock screen, headphones, a phone call): show it as paused.
    const onPause = () => {
      if (rt.current.status === 'playing' && !rt.current.finished && audio.currentTime < (rt.current.queue[rt.current.index]?.end ?? 0)) {
        stopLoop()
        setStatus('paused')
      }
    }
    // Played from outside (lock screen / headphone play button).
    const onPlay = () => {
      if (rt.current.status === 'paused' && !rt.current.finished) {
        stopLoop()
        setStatus('playing')
        rt.current.raf = requestAnimationFrame(frame)
      }
    }
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('play', onPlay)
    // The wake lock is dropped when the page is hidden; take it again when it comes back.
    const onVisible = () => document.visibilityState === 'visible' && void keepAwake(rt.current.status === 'playing' || rt.current.status === 'turn')
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('play', onPlay)
      document.removeEventListener('visibilitychange', onVisible)
      stop()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { surah, mode, item, status, time, loop, rate, turn, short, load, play, playAll, pause, resume, stop, justStarted, setLoop, setRate, setTurn, setShort }
}

export type Player = ReturnType<typeof usePlayer>
