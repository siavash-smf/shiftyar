"use client"
import { useEffect, useRef } from "react"

export type Mood = "idle" | "listening" | "thinking" | "speaking" | "happy" | "oops"

/** Shiftyar: the body is a picture, the face is drawn live on its screen, so the mouth really follows the voice. */
export function Face({ mood, level, onPoke }: { mood: Mood; level: () => number; onPoke: () => void }) {
  const root = useRef<HTMLButtonElement>(null)
  const eyes = useRef<SVGGElement>(null)
  const lids = useRef<SVGGElement>(null)
  const mouth = useRef<SVGPathElement>(null)
  const halo = useRef<HTMLSpanElement>(null)
  const live = useRef({ mood, level })
  live.current = { mood, level }

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches
    let raf = 0, open = 0, gx = 0, gy = 0, tx = 0, ty = 0, blinkAt = performance.now() + 2500
    const look = (e: PointerEvent) => {
      const r = root.current?.getBoundingClientRect()
      if (!r) return
      tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 500))
      ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 3) / 400))
    }
    addEventListener("pointermove", look)
    const frame = (t: number) => {
      const { mood, level } = live.current
      const v = mood === "speaking" || mood === "listening" ? level() : 0
      open += (v - open) * 0.45
      let x = tx, y = ty
      if (mood === "thinking" && !still) { x = Math.sin(t / 620) * 0.9; y = -0.9 }
      gx += (x - gx) * 0.12
      gy += (y - gy) * 0.12
      eyes.current?.setAttribute("transform", `translate(${gx * 20} ${gy * 13})`)
      let lid = 1
      if (!still && t > blinkAt) {
        const p = (t - blinkAt) / 170
        lid = p < 1 ? Math.abs(1 - 2 * p) : 1
        if (p >= 1) blinkAt = t + 2200 + Math.random() * 3600
      }
      if (lids.current) lids.current.style.transform = `scaleY(${Math.max(0.08, lid)})`
      if (mouth.current) {
        const w = mood === "thinking" ? 26 : mood === "listening" ? 20 : mood === "oops" ? 34 : 52 - open * 12
        const h = mood === "speaking" ? 6 + open * 62 : mood === "listening" ? 12 + open * 8 : 0
        // Closed: a smile (or a flat line). Open: the same corners with a jaw that drops with the voice.
        const bend = mood === "happy" ? 34 : mood === "thinking" ? 0 : mood === "oops" ? -18 : 20
        mouth.current.setAttribute("d", h > 0 ? `M${252 - w} 268 Q252 ${262 - open * 6} ${252 + w} 268 Q252 ${276 + h} ${252 - w} 268Z` : `M${252 - w} 268 Q252 ${268 + bend} ${252 + w} 268`)
        mouth.current.setAttribute("fill", h > 0 ? "#ffc629" : "none")
      }
      if (halo.current) halo.current.style.transform = `translateX(-50%) scale(${1 + (mood === "listening" || mood === "speaking" ? open * 0.12 : 0)})`
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); removeEventListener("pointermove", look) }
  }, [])

  return (
    <button ref={root} type="button" className="bot" data-mood={mood} onClick={onPoke} aria-label="شیفت‌یار؛ بزن تا سلام کند">
      <span className="halo" ref={halo} aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/shiftyar.webp" alt="" width={1000} height={1366} draggable={false} />
      <svg viewBox="0 0 505 396" className="screen" aria-hidden>
        <g ref={eyes}>
          <g ref={lids} className="lids">
            {mood === "happy" ? (
              <g fill="none" stroke="#fff" strokeWidth="17" strokeLinecap="round"><path d="M128 176q34-44 68 0" /><path d="M308 176q34-44 68 0" /></g>
            ) : (
              <g fill="#fff">
                <rect x={mood === "listening" ? 139 : 145} y={mood === "listening" ? 112 : 120} width={mood === "listening" ? 48 : 36} height={mood === "listening" ? 88 : 72} rx="24" />
                <rect x={mood === "listening" ? 317 : 323} y={mood === "listening" ? 112 : 120} width={mood === "listening" ? 48 : 36} height={mood === "listening" ? 88 : 72} rx="24" />
              </g>
            )}
          </g>
        </g>
        <path ref={mouth} stroke="#ffc629" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" fill="none" d="M200 268Q252 288 304 268" />
      </svg>
    </button>
  )
}
