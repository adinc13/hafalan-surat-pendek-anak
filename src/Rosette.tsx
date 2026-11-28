/** Ayah / surah number inside an eight-pointed star, like the markers in a printed mushaf. */
export function Rosette({ n, size = 40, active = false }: { n: number; size?: number; active?: boolean }) {
  return (
    <span className={`rosette ${active ? 'active' : ''}`} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 40 40" width={size} height={size}>
        <rect x="8" y="8" width="24" height="24" rx="3" />
        <rect x="8" y="8" width="24" height="24" rx="3" transform="rotate(45 20 20)" />
      </svg>
      <span>{n}</span>
    </span>
  )
}
