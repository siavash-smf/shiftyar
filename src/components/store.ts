"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { AgentEvent, Brain, Doc, ExamResult, Memory, Pack, Setup, Skill, ToolName, Turn } from "@/lib/types"

export type Msg = Turn & { id: string; costUsd?: number; ms?: number; steps?: number; failed?: boolean; version?: string; spoken?: boolean }
export type Round = { id: string; label: string; score: number; of: number; at: number }
/** What this visitor changed, plus their desk. It stays in their own browser. */
type Saved = {
  instructions?: string; docs?: Doc[]; skills?: Skill[]; toolsOff: ToolName[]; brain: Brain
  memory: Memory; chat: Msg[]; rounds: Round[]; checks: Record<string, boolean>; aloud: boolean; broken: string | null
}
const KEY = "shiftyar-v1"
const EMPTY: Saved = { toolsOff: [], brain: "haiku", memory: { notes: [], prefs: [] }, chat: [], rounds: [], checks: {}, aloud: false, broken: null }

export function useStore(pack: Pack) {
  const [s, setS] = useState<Saved>(EMPTY)
  const loaded = useRef(false)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) setS({ ...EMPTY, ...JSON.parse(raw) })
    } catch {}
    loaded.current = true
  }, [])
  useEffect(() => {
    if (!loaded.current) return
    try { localStorage.setItem(KEY, JSON.stringify({ ...s, chat: s.chat.slice(-40) })) } catch {}
  }, [s])

  const patch = useCallback((p: Partial<Saved> | ((x: Saved) => Partial<Saved>)) => setS((x) => ({ ...x, ...(typeof p === "function" ? p(x) : p) })), [])
  const setup: Setup = useMemo(() => ({
    instructions: s.instructions ?? pack.instructions, docs: s.docs ?? pack.docs, skills: s.skills ?? pack.skills, toolsOff: s.toolsOff, brain: s.brain,
  }), [s.instructions, s.docs, s.skills, s.toolsOff, s.brain, pack])
  /** Only the changed parts travel with a request. */
  const sent = useMemo(() => ({ instructions: s.instructions, docs: s.docs, skills: s.skills, toolsOff: s.toolsOff, brain: s.brain }), [s.instructions, s.docs, s.skills, s.toolsOff, s.brain])
  /** Names this exact mix of parts. Answers from different versions are kept apart, so a comparison is fair. */
  const version = useMemo(() => {
    let h = 0
    for (const c of JSON.stringify(sent)) h = (h * 31 + c.charCodeAt(0)) | 0
    return String(h)
  }, [sent])
  const changed = { instructions: s.instructions !== undefined, docs: s.docs !== undefined, skills: s.skills !== undefined, tools: s.toolsOff.length > 0 }
  const healthy = () => patch({ instructions: undefined, docs: undefined, skills: undefined, toolsOff: [], broken: null })
  return { s, patch, setup, sent, version, changed, healthy, original: pack, reset: () => setS(EMPTY) }
}
export type Store = ReturnType<typeof useStore>

/** Calls the agent and hands over each step of its loop as it happens. */
export async function callAgent(body: unknown, on: (e: AgentEvent) => void) {
  const r = await fetch("/api/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  if (!r.ok || !r.body) {
    const j = await r.json().catch(() => null)
    return on({ t: "error", message: j?.message ?? "به شیفت‌یار وصل نشد. اینترنتت را چک کن و دوباره بفرست." })
  }
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    const lines = (rest + value).split("\n")
    rest = lines.pop() ?? ""
    for (const l of lines) if (l) on(JSON.parse(l) as AgentEvent)
  }
}

export async function callExam(id: string, setup: unknown): Promise<ExamResult | { message: string }> {
  try {
    const r = await fetch("/api/exam", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, setup }) })
    return await r.json()
  } catch {
    return { message: "وصل نشد. دوباره امتحان کن." }
  }
}
