import * as z from "zod/v4"
import { LIMITS } from "./config"
import { loadPack } from "./pack"
import type { Memory, Setup } from "./types"

const TOOL = z.enum(["find_booking", "search_knowledge", "calc_penalty", "shift_notes", "load_skill"])

const setupSchema = z.object({
  instructions: z.string().max(LIMITS.instructionsChars).optional(),
  docs: z.array(z.object({ id: z.string().min(1).max(120), title: z.string().max(200), text: z.string().max(LIMITS.docChars) })).max(LIMITS.docs)
    .refine((d) => d.reduce((s, x) => s + x.text.length, 0) <= LIMITS.allDocsChars).optional(),
  skills: z.array(z.object({ name: z.string().max(60), description: z.string().max(600), body: z.string().max(8000) })).max(8).optional(),
  toolsOff: z.array(TOOL).max(5).optional(),
  brain: z.enum(["haiku", "sonnet"]).optional(),
})

const s = (max: number) => z.string().max(max)
export const memorySchema = z.object({
  notes: z.array(z.object({ id: s(60), code: s(40), topic: s(400), label: s(60), next: s(400), at: s(40) })).max(30),
  prefs: z.array(s(200)).max(10),
})

export const agentBody = z.object({
  text: z.string().trim().min(1).max(LIMITS.inputChars),
  spoken: z.boolean().default(false),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().min(1).max(6000) })).max(40).default([]),
  memory: memorySchema.default({ notes: [], prefs: [] }),
  setup: setupSchema.default({}),
})

export const examBody = z.object({ id: z.string().max(40), setup: setupSchema.default({}) })
export const searchBody = z.object({ query: z.string().trim().min(2).max(200), docs: setupSchema.shape.docs })

/** What the visitor did not change comes from the class pack. */
export function fullSetup(s: z.infer<typeof setupSchema>): Setup {
  const p = loadPack()
  return { instructions: s.instructions ?? p.instructions, docs: s.docs ?? p.docs, skills: s.skills ?? p.skills, toolsOff: s.toolsOff ?? [], brain: s.brain ?? "haiku" }
}

export const freshMemory = (): Memory => ({ notes: [], prefs: [] })
export const bad = (message: string, status = 400) => Response.json({ message }, { status })
