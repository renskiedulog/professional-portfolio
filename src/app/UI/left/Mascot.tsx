import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent } from 'react'

const DIRECTIONS = [
  'up-left',
  'up',
  'up-right',
  'left',
  'center',
  'right',
  'down-left',
  'down',
  'down-right',
] as const

const REACTIONS = [
  'blink',
  'heart',
  'sparkle',
  'surprised',
  'wink',
  'bashful',
  'sleepy',
  'dizzy',
  'delighted',
] as const

type Direction = (typeof DIRECTIONS)[number]
type Reaction = (typeof REACTIONS)[number]

// Clockwise from the right, matching atan2 with y pointing down.
const CLOCKWISE: Direction[] = [
  'right',
  'down-right',
  'down',
  'down-left',
  'left',
  'up-left',
  'up',
  'up-right',
]
const SECTOR = (Math.PI * 2) / CLOCKWISE.length
const HYSTERESIS = 0.12
const DEAD_ZONE = 70

const PAYOFFS: Reaction[] = ['heart', 'sparkle', 'wink', 'bashful', 'delighted']
const BOOP_PAYOFF = 120
const BOOP_END = 560
const SQUASH_MS = 420
const DIZZY_AFTER = 4
const DIZZY_WINDOW = 1600
const DIZZY_END = 1100
// With a mouse the reaction holds until the pointer moves this far from the click.
const HOLD_SLOP = 6
// A click this soon after the pointer moved faster than FAST_SPEED (px/ms) is a surprise.
const FAST_SPEED = 1.5
const FAST_WINDOW = 400
// No pointer, scroll or key activity for this long puts it to sleep.
const IDLE_MS = 30_000

const SQUASH: Keyframe[] = [
  { transform: 'scale(1, 1)', easing: 'ease-in' },
  { transform: 'scale(1.10, 0.86)', offset: 0.18, easing: 'ease-out' },
  { transform: 'scale(0.95, 1.08)', offset: 0.45, easing: 'ease-in-out' },
  { transform: 'scale(1.03, 0.97)', offset: 0.72, easing: 'ease-in-out' },
  { transform: 'scale(1, 1)' },
]

// background-size 300% makes each cell a clean 0/50/100% step on both axes.
function cell(index: number): CSSProperties {
  return { backgroundPosition: `${(index % 3) * 50}% ${Math.floor(index / 3) * 50}%` }
}

function wrap(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

const layer: CSSProperties = {
  position: 'absolute',
  inset: 0,
  backgroundSize: '300% 300%',
  backgroundRepeat: 'no-repeat',
}

export type MascotProps = {
  /** The 3x3 sheet of head directions. A served path, or an imported image. */
  directions: string
  /** The 3x3 sheet of expressions. */
  reactions: string
  size?: number
  className?: string
  /** What a screen reader calls it. */
  label?: string
}

export function Mascot(props: MascotProps) {
  const { directions, reactions, size = 140, className, label = 'mascot' } = props

  const buttonRef = useRef<HTMLButtonElement>(null)
  const squashRef = useRef<HTMLSpanElement>(null)
  const timersRef = useRef<number[]>([])
  const boopsRef = useRef({ count: 0, at: 0 })
  const heldRef = useRef<{ x: number; y: number } | null>(null)
  const fastAtRef = useRef(0)
  const lastPayoffRef = useRef<Reaction | null>(null)
  const asleepRef = useRef(false)
  const [direction, setDirection] = useState<Direction>('center')
  const [reaction, setReaction] = useState<Reaction | null>(null)

  useEffect(() => {
    let idle = 0
    const activity = () => {
      if (asleepRef.current) {
        asleepRef.current = false
        setReaction(null)
      }
      window.clearTimeout(idle)
      idle = window.setTimeout(() => {
        heldRef.current = null
        asleepRef.current = true
        setReaction('sleepy')
      }, IDLE_MS)
    }
    const events = ['pointermove', 'pointerdown', 'scroll', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, activity, { passive: true }))
    activity()
    return () => {
      window.clearTimeout(idle)
      events.forEach((e) => window.removeEventListener(e, activity))
    }
  }, [])

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return
    }

    let sector = -1
    let pointer: { x: number; y: number } | null = null

    const aim = () => {
      const button = buttonRef.current
      if (!button || !pointer) {
        return
      }

      const box = button.getBoundingClientRect()
      const dx = pointer.x - (box.left + box.width / 2)
      const dy = pointer.y - (box.top + box.height / 2)

      if (Math.hypot(dx, dy) < DEAD_ZONE) {
        sector = -1
        setDirection('center')
        return
      }

      // Hold the current sector until the pointer is well past its edge.
      const angle = Math.atan2(dy, dx)
      if (sector !== -1 && Math.abs(wrap(angle - sector * SECTOR)) < SECTOR / 2 + HYSTERESIS) {
        return
      }

      sector = (Math.round(angle / SECTOR) + CLOCKWISE.length) % CLOCKWISE.length
      setDirection(CLOCKWISE[sector])
    }

    let last = { x: 0, y: 0, t: 0 }

    const onPointerMove = (event: PointerEvent) => {
      const t = event.timeStamp
      const dt = t - last.t
      if (dt > 0 && Math.hypot(event.clientX - last.x, event.clientY - last.y) / dt > FAST_SPEED) {
        fastAtRef.current = Date.now()
      }
      last = { x: event.clientX, y: event.clientY, t }
      pointer = { x: event.clientX, y: event.clientY }
      const held = heldRef.current
      if (held && Math.hypot(pointer.x - held.x, pointer.y - held.y) > HOLD_SLOP) {
        heldRef.current = null
        timersRef.current.forEach(window.clearTimeout)
        timersRef.current = []
        setReaction(null)
      }
      aim()
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('scroll', aim, { passive: true })

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', aim)
    }
  }, [])

  useEffect(() => {
    return () => {
      timersRef.current.forEach(window.clearTimeout)
    }
  }, [])

  const boop = (event: MouseEvent) => {
    timersRef.current.forEach(window.clearTimeout)
    timersRef.current = []

    const later = (ms: number, next: Reaction | null) => {
      timersRef.current.push(window.setTimeout(() => setReaction(next), ms))
    }

    const now = Date.now()
    const boops = boopsRef.current
    boops.count = now - boops.at < DIZZY_WINDOW ? boops.count + 1 : 1
    boops.at = now

    // Touch screens have no hover to end the reaction, so they keep the timed reset.
    const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    heldRef.current = hover ? { x: event.clientX, y: event.clientY } : null

    if (boops.count >= DIZZY_AFTER) {
      boops.count = 0
      setReaction('dizzy')
      if (!hover) later(DIZZY_END, null)
    } else if (now - fastAtRef.current < FAST_WINDOW) {
      setReaction('surprised')
      if (!hover) later(BOOP_END, null)
    } else {
      const pool = PAYOFFS.filter((r) => r !== lastPayoffRef.current)
      const payoff = pool[Math.floor(Math.random() * pool.length)]
      lastPayoffRef.current = payoff
      setReaction('blink')
      later(BOOP_PAYOFF, payoff)
      if (!hover) later(BOOP_END, null)
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    // Per-keyframe easing with the effect itself linear: an easing on the effect
    // would reinterpret every offset and front-load the whole bounce.
    squashRef.current?.animate(SQUASH, { duration: SQUASH_MS, easing: 'linear' })
  }

  // Inline styles so the file drops into any project without a CSS framework.
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={boop}
      aria-label={`Boop the ${label}`}
      className={className}
      style={{
        position: 'relative',
        display: 'block',
        flexShrink: 0,
        width: size,
        height: size,
        padding: 0,
        border: 0,
        background: 'transparent',
        appearance: 'none',
        cursor: 'pointer',
        userSelect: 'none',
      }}
    >
      <span
        ref={squashRef}
        style={{ position: 'relative', display: 'block', width: '100%', height: '100%', transformOrigin: '50% 78%' }}
      >
        <span
          style={{
            ...layer,
            backgroundImage: `url(${directions})`,
            ...cell(DIRECTIONS.indexOf(direction)),
            opacity: reaction ? 0 : 1,
          }}
        />
        {/* Always mounted so the sheet is fetched up front, never on the first click. */}
        <span
          style={{
            ...layer,
            backgroundImage: `url(${reactions})`,
            ...cell(REACTIONS.indexOf(reaction ?? 'blink')),
            opacity: reaction ? 1 : 0,
          }}
        />
      </span>
    </button>
  )
}
