import { useEffect, useRef, useState } from 'react'
import { buildQueue, type Mode, type QueueItem, type Surah } from './queue'

export type Status = 'stopped' | 'playing' | 'paused' | 'turn'

/**
 * One <audio> for the whole app. Plays a queue of time ranges from the surah mp3,
 * optionally looping, with an optional silent "your turn" gap after each range.
 */
export function usePlayer() {
  const audio = useRef<HTMLAudioElement>(new Audio())
  const [surah, setSurah] = useState<Surah | null>(null)
  const [mode, setMode] = useState<Mode | null>(null)
  const [item, setItem] = useState<QueueItem | null>(null)
  const [status, setStatus] = useState<Status>('stopped')
  const [time, setTime] = useState(0)
  const [loop, setLoopState] = useState(false)
  const [rate, setRateState] = useState(1)
  const [turn, setTurnState] = useState(false)
  // Live values for the playback loop (state would be stale inside callbacks).
  const rt = useRef({ queue: [] as QueueItem[], index: 0, loop: false, turn: false, gen: 0, timer: 0, raf: 0 })

  function stopLoop() {
    cancelAnimationFrame(rt.current.raf)
    clearTimeout(rt.current.timer)
  }

  function tick() {
    const a = audio.current
    const q = rt.current.queue[rt.current.index]
    setTime(a.currentTime)
    if (q && a.currentTime >= q.end) {
      a.pause()
      finishItem()
      return
    }
    rt.current.raf = requestAnimationFrame(tick)
  }

  function finishItem() {
    const q = rt.current.queue[rt.current.index]
    if (rt.current.turn && q) {
      // Silence about as long as the part, so the child can repeat it.
      setStatus('turn')
      const gen = rt.current.gen
      rt.current.timer = window.setTimeout(() => gen === rt.current.gen && next(), ((q.end - q.start) / audio.current.playbackRate) * 1000 + 700)
    } else next()
  }

  function next() {
    rt.current.index++
    if (rt.current.index >= rt.current.queue.length) {
      if (!rt.current.loop) return stop()
      rt.current.index = 0
    }
    void playCurrent()
  }

  async function playCurrent() {
    const a = audio.current
    const q = rt.current.queue[rt.current.index]
    const gen = rt.current.gen
    if (a.readyState < 1) await new Promise((r) => a.addEventListener('loadedmetadata', r, { once: true }))
    if (gen !== rt.current.gen) return
    setItem(q)
    a.currentTime = q.start
    setStatus('playing')
    await a.play().catch(() => setStatus('paused'))
    stopLoop()
    rt.current.raf = requestAnimationFrame(tick)
  }

  function play(s: Surah, m: Mode, repeat: number, loopIt = rt.current.loop) {
    stopLoop()
    rt.current.gen++
    const a = audio.current
    if (surah?.id !== s.id) {
      a.src = `${import.meta.env.BASE_URL}${s.audio}`
      a.preservesPitch = true
    }
    a.playbackRate = rate
    setSurah(s)
    setMode(m)
    rt.current.queue = buildQueue(s, m, repeat)
    rt.current.index = 0
    setLoop(loopIt)
    void playCurrent()
  }

  function pause() {
    stopLoop()
    rt.current.gen++
    audio.current.pause()
    setStatus('paused')
  }

  function resume() {
    if (status !== 'paused') return
    rt.current.gen++
    void audio.current.play()
    setStatus('playing')
    rt.current.raf = requestAnimationFrame(tick)
  }

  function stop() {
    stopLoop()
    rt.current.gen++
    audio.current.pause()
    setStatus('stopped')
    setItem(null)
    setMode(null)
  }

  function setLoop(v: boolean) {
    rt.current.loop = v
    setLoopState(v)
  }
  function setTurn(v: boolean) {
    rt.current.turn = v
    setTurnState(v)
  }
  function setRate(v: number) {
    audio.current.playbackRate = v
    setRateState(v)
  }

  useEffect(() => () => stop(), []) // eslint-disable-line react-hooks/exhaustive-deps

  return { surah, mode, item, status, time, loop, rate, turn, play, pause, resume, stop, setLoop, setRate, setTurn }
}

export type Player = ReturnType<typeof usePlayer>
