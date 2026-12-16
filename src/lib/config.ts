import type { Brain } from "./types"

/** The story's clock: every answer in the exam is right for this moment, 18 Azar 1405, 10:00 Tehran. */
export const NOW = new Date("2026-12-09T10:00:00+03:30")
export const NOW_FA = "چهارشنبه ۱۸ آذر ۱۴۰۵، ساعت ۱۰:۰۰ به وقت تهران"

// Dollars per million tokens (cache writes are 1.25x input).
export const BRAINS: Record<Brain, { id: string; input: number; output: number; cacheRead: number; cacheWrite: number; fallback: boolean }> = {
  haiku: { id: "claude-haiku-5-5", input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125, fallback: false },
  sonnet: { id: "claude-sonnet-5-5", input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, fallback: true },
}

/** The daily budget in dollars. A value that is not a plain number stops the app: ignoring it would mean no ceiling at all. */
export function dailyBudget(): number {
  if (process.env.SHIFTYAR_DAILY_BUDGET_USD === undefined) return 15
  const raw = env("SHIFTYAR_DAILY_BUDGET_USD")
  if (!/^\d+(\.\d+)?$/.test(raw) || !Number.isFinite(Number(raw)))
    throw new Error(`SHIFTYAR_DAILY_BUDGET_USD must be a plain number in English digits, such as 15 or 2.5, but it is "${raw}"`)
  return Number(raw)
}

export const LIMITS = {
  messagesPerVisitor: 300,
  sonnetPerVisitor: 6,
  voicePerVisitor: 200,
  // Anyone can drop their cookie and come back as a new visitor, so each address has its own ceilings too.
  // A whole class can share one address, so these are far above what one person needs.
  perIp: 6000,
  sonnetPerIp: 60,
  voicePerIp: 2000,
  // On the public site, one address may spend at most this share of the daily budget. The rest stays for everybody else.
  budgetSharePerIp: 0.5,
  dailyBudgetUsd: dailyBudget(),
  maxTokens: 6000,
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
