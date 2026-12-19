'use client'
import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'

interface TiltOptions {
  max?: number
}

interface Tilt<T extends HTMLElement> {
  ref: RefObject<T | null>
  style: CSSProperties
}

const PERSPECTIVE = 900
const FOLLOW_MS = 90
const RELEASE_MS = 240
const SETTLE = 0.002
const VARS = ['--tilt-x', '--tilt-y', '--glare-x', '--glare-y', '--tilt-active']

const tiltStyle: CSSProperties = { transformStyle: 'preserve-3d' }

export const tiltGlareStyle: CSSProperties = {
  background:
    'radial-gradient(circle at calc(var(--glare-x, 50) * 1%) calc(var(--glare-y, 50) * 1%), var(--foreground), transparent 62%)',
  opacity: 'calc(var(--tilt-active, 0) * 0.07)',
}

const clamp = (value: number) => Math.min(1, Math.max(-1, value))

export function useTilt<T extends HTMLElement>({ max = 7 }: TiltOptions = {}): Tilt<T> {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const coarse = window.matchMedia('(pointer: coarse)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const target = { x: 0, y: 0, active: 0 }
    const current = { x: 0, y: 0, active: 0 }
    let frame = 0
    let last = 0
    let attached = false

    const paint = () => {
      el.style.transform = `perspective(${PERSPECTIVE}px) rotateX(${(-current.y * max).toFixed(3)}deg) rotateY(${(current.x * max).toFixed(3)}deg)`
      el.style.setProperty('--tilt-x', current.x.toFixed(4))
      el.style.setProperty('--tilt-y', current.y.toFixed(4))
      el.style.setProperty('--glare-x', (50 + current.x * 50).toFixed(2))
      el.style.setProperty('--glare-y', (50 + current.y * 50).toFixed(2))
      el.style.setProperty('--tilt-active', current.active.toFixed(3))
    }

    const clear = () => {
      current.x = 0
      current.y = 0
      current.active = 0
      el.style.transform = ''
      VARS.forEach((name) => el.style.removeProperty(name))
    }

    const tick = (now: number) => {
      const dt = Math.min(now - last, 64)
      last = now
      const k = 1 - Math.exp(-dt / (target.active > 0 ? FOLLOW_MS : RELEASE_MS))
      current.x += (target.x - current.x) * k
      current.y += (target.y - current.y) * k
      current.active += (target.active - current.active) * k
      const settled =
        Math.abs(target.x - current.x) < SETTLE &&
        Math.abs(target.y - current.y) < SETTLE &&
        Math.abs(target.active - current.active) < SETTLE
      if (settled && target.active === 0) {
        frame = 0
        clear()
        return
      }
      paint()
      frame = settled ? 0 : requestAnimationFrame(tick)
    }

    const schedule = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      target.x = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1)
      target.y = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1)
      target.active = 1
      schedule()
    }

    const onLeave = () => {
      target.x = 0
      target.y = 0
      target.active = 0
      schedule()
    }

    const attach = () => {
      el.addEventListener('pointermove', onMove)
      el.addEventListener('pointerleave', onLeave)
      el.addEventListener('pointercancel', onLeave)
      attached = true
    }

    const detach = () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('pointercancel', onLeave)
      cancelAnimationFrame(frame)
      frame = 0
      target.x = 0
      target.y = 0
      target.active = 0
      clear()
      attached = false
    }

    const sync = () => {
      const enabled = !coarse.matches && !reduced.matches
      if (enabled && !attached) attach()
      if (!enabled && attached) detach()
    }

    sync()
    coarse.addEventListener('change', sync)
    reduced.addEventListener('change', sync)

    return () => {
      coarse.removeEventListener('change', sync)
      reduced.removeEventListener('change', sync)
      if (attached) detach()
    }
  }, [max])

  return { ref, style: tiltStyle }
}
