import type { Brain } from "./types"

/** The story's clock: every answer in the exam is right for this moment, 18 Azar 1405, 10:00 Tehran. */
export const NOW = new Date("2026-12-09T10:00:00+03:30")
export const NOW_FA = "چهارشنبه ۱۸ آذر ۱۴۰۵، ساعت ۱۰:۰۰ به وقت تهران"

// Dollars per million tokens (cache writes are 1.25x input).
export const BRAINS: Record<Brain, { id: string; input: number; output: number; cacheRead: number; cacheWrite: number; fallback: boolean }> = {
  haiku: { id: "claude-haiku-5-5", input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125, fallback: false },
  sonnet: { id: "claude-sonnet-5-5", input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, fallback: true },
}

export const LIMITS = {
  messagesPerVisitor: 300,
  sonnetPerVisitor: 6,
  voicePerVisitor: 200,
  // A whole office can share one address, so this only stops scripts.
  perIp: 6000,
  dailyBudgetUsd: Number(process.env.SHIFTYAR_DAILY_BUDGET_USD ?? 15),
  inputChars: 1500,
  instructionsChars: 14_000,
  docs: 40,
  docChars: 8_000,
  allDocsChars: 60_000,
  maxSteps: 8,
  history: 12,
}

export function env(name: string): string {
  const raw = process.env[name]
  if (!raw) throw new Error(`Missing environment variable ${name}`)
  return raw.trim().replace(/^"|"$/g, "").replace(/\\n$/, "").trim()
}
