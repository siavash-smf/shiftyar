// Shared by the server and the page. Everything the visitor can change travels with each request,
// so one person's edits never reach anyone else.

export type Doc = { id: string; title: string; text: string }
export type Skill = { name: string; description: string; body: string }
export type ToolName = "find_booking" | "search_knowledge" | "calc_penalty" | "shift_notes" | "load_skill"
export type Note = { id: string; code: string; topic: string; label: string; next: string; at: string }
export type Memory = { notes: Note[]; prefs: string[] }
export type Brain = "haiku" | "sonnet"

export type Setup = {
  instructions: string
  docs: Doc[]
  skills: Skill[]
  toolsOff: ToolName[]
  brain: Brain
}

export type Pack = { card: string; instructions: string; docs: Doc[]; skills: Skill[]; bookings: Record<string, string>[] }

export type Turn = { role: "user" | "assistant"; text: string }

export type Hit = { doc: string; title: string; date: string; score: number; byWord: number; byMeaning: number; text: string }

export type AgentEvent =
  | { t: "think"; step: number }
  | { t: "tool"; id: string; name: ToolName; input: Record<string, unknown> }
  | { t: "result"; id: string; name: ToolName; ok: boolean; line: string; data: unknown }
  | { t: "text"; delta: string }
  | { t: "memory"; memory: Memory; line: string }
  | { t: "done"; reply: string; costUsd: number; ms: number; steps: number; model: string }
  | { t: "error"; message: string }

export type Verdict = { ok: boolean; why: string }
export type ExamResult = {
  id: string
  pass: boolean
  number: Verdict | null
  source: Verdict | null
  behavior: Verdict | null
  reply: string
  costUsd: number
  ms: number
  trace: AgentEvent[]
}
