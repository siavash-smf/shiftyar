"use client"
import { useEffect, useState, type RefObject } from "react"
import { LEFT, PARTS, RIGHT, type PartId } from "./parts"

export function Signs({ side, status, lit, changed, onOpen }: { side: "right" | "left"; status: Record<PartId, string>; lit: Set<PartId>; changed: Set<PartId>; onOpen: (p: PartId) => void }) {
  return (
    <nav className={`signs ${side}`} aria-label={side === "right" ? "بخش‌های ایجنت" : "بخش‌های دیگر ایجنت"}>
      {(side === "right" ? RIGHT : LEFT).map((id) => {
        const p = PARTS[id]
        return (
          <button key={id} type="button" className="sign" data-part={id} data-lit={lit.has(id) || undefined} onClick={() => onOpen(id)}>
            <span className="pict"><p.icon size={22} strokeWidth={2.1} aria-hidden /></span>
            <span className="txt"><b>{p.name}</b><small>{status[id]}</small></span>
            {changed.has(id) && <em>تغییر کرده</em>}
          </button>
        )
      })}
    </nav>
  )
}

type Line = { id: PartId; d: string }
/** Floor lines from every sign to the character, like the coloured lines that lead you through a terminal. */
export function Lines({ stage, lit }: { stage: RefObject<HTMLElement | null>; lit: Set<PartId> }) {
  const [lines, setLines] = useState<Line[]>([])
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const draw = () => {
      const s = el.getBoundingClientRect()
      const bot = el.querySelector(".bot")!.getBoundingClientRect()
      const y = bot.top - s.top + bot.height * 0.42
      setLines([...el.querySelectorAll<HTMLElement>(".sign")].map((b) => {
        const r = b.getBoundingClientRect()
        const right = r.left > bot.left
        const from = (right ? r.left : r.right) - s.left
        const trunk = from + (right ? -30 : 30)
        const to = (right ? bot.right - bot.width * 0.1 : bot.left + bot.width * 0.1) - s.left
        const sy = r.top - s.top + r.height / 2
        const gap = Math.abs(y - sy)
        const c = Math.min(14, gap / 2)
        const dy = Math.sign(y - sy) * c
        const dx = right ? -c : c
        return { id: b.dataset.part as PartId, d: gap < 2 ? `M${from} ${y}H${to}` : `M${from} ${sy}H${trunk - dx}Q${trunk} ${sy} ${trunk} ${sy + dy}V${y - dy}Q${trunk} ${y} ${trunk + dx} ${y}H${to}` }
      }))
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    el.querySelectorAll(".sign,.bot").forEach((x) => ro.observe(x))
    return () => ro.disconnect()
  }, [stage])
  return (
    <svg className="lines" aria-hidden>
      {lines.map((l) => <path key={l.id} d={l.d} />)}
      {lines.filter((l) => lit.has(l.id)).map((l) => <path key={`${l.id}on`} d={l.d} className="on" />)}
    </svg>
  )
}
