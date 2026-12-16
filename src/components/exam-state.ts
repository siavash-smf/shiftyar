"use client"
import { useCallback, useRef, useState } from "react"
import { BROKEN } from "@/lib/broken"
import { fa } from "@/lib/fa"
import type { PublicCase } from "@/lib/cases"
import type { ExamResult } from "@/lib/types"
import { callExam, type Store } from "./store"

export type Seat = { state: "waiting" | "running" | "done" | "failed"; tries: ExamResult[]; message?: string }

/** Runs exam questions a few at a time and keeps the latest result of each. */
export function useExam(store: Store, cases: PublicCase[]) {
  const [seats, setSeats] = useState<Record<string, Seat>>({})
  const [running, setRunning] = useState(false)
  const busy = useRef(false)
  const live = useRef(store)
  live.current = store

  const run = useCallback(async (ids: string[], times = 1) => {
    if (busy.current) return
    busy.current = true
    setRunning(true)
    const { sent, changed, s } = live.current
    const jobs = ids.flatMap((id) => Array.from({ length: times }, () => id))
    setSeats((x) => ({ ...x, ...Object.fromEntries(ids.map((id) => [id, { state: "waiting", tries: [] } as Seat])) }))
    const got: Record<string, boolean> = {}
    let blocked = ""
    const worker = async () => {
      for (let id = jobs.shift(); id && !blocked; id = jobs.shift()) {
        const now = id
        setSeats((x) => ({ ...x, [now]: { ...x[now], state: "running" } }))
        const r = await callExam(now, sent)
        if ("message" in r) {
          if (/سهم|بودجه|شبکه/.test(r.message)) blocked = r.message
          setSeats((x) => ({ ...x, [now]: { ...x[now], state: "failed", message: r.message } }))
        } else {
          got[now] = r.pass
          setSeats((x) => ({ ...x, [now]: { state: x[now].tries.length + 1 < times ? "running" : "done", tries: [...x[now].tries, r] } }))
        }
      }
    }
    await Promise.all(Array.from({ length: 5 }, worker))
    if (blocked) setSeats((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.state === "waiting" || v.state === "running" ? { ...v, state: "failed", message: blocked } : v])))
    const exam = cases.filter((c) => c.kind === "exam")
    // Only a full, uninterrupted sitting counts as a score.
    if (times === 1 && exam.every((c) => c.id in got)) {
      const names = [changed.instructions && "دستورالعمل", changed.docs && "دانش", changed.skills && "اسکیل", changed.tools && "ابزار"].filter(Boolean)
      const label = s.broken ? `نسخه‌ی خراب ${fa(BROKEN.findIndex((b) => b.id === s.broken) + 1)}` : names.length ? `تغییر در ${names.join(" و ")}` : "نسخه‌ی سالم"
      live.current.patch((x) => ({ rounds: [...x.rounds, { id: crypto.randomUUID(), label, score: exam.filter((c) => got[c.id]).length, of: exam.length, at: Date.now() }].slice(-8) }))
    }
    busy.current = false
    setRunning(false)
  }, [cases])

  return { seats, running, run, clear: () => setSeats({}) }
}
export type Exam = ReturnType<typeof useExam>
