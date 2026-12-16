import { createHash, randomUUID } from "node:crypto"
import { cookies, headers } from "next/headers"
import { getCache } from "@vercel/functions"
import { LIMITS } from "./config"

// Counters live in Vercel's runtime cache for a day. They are approximate (two requests at the same instant can
// count as one), which is fine for per-person shares; the hard ceiling is the spend limit on the API key itself.
const cache = () => getCache({ namespace: "shiftyar" })
const day = () => new Date().toISOString().slice(0, 10)
const DAY = 60 * 60 * 26

async function read(key: string): Promise<number> {
  try {
    return Number((await cache().get(`${day()}:${key}`)) ?? 0)
  } catch {
    return 0
  }
}
async function add(key: string, by: number) {
  try {
    await cache().set(`${day()}:${key}`, (await read(key)) + by, { ttl: DAY })
  } catch (e) {
    console.error("counter", key, e)
  }
}

// The class budget must hold when forty people sit the exam at once, and one shared counter would lose most of those
// writes. So each server process keeps its own exact total and saves it in its own slot; the budget is the sum of the slots.
const SLOTS = 24
const slot = Math.floor(Math.random() * SLOTS)
let own = { day: "", usd: 0 }
let seen = { at: 0, usd: 0 }
async function ownTotal() {
  if (own.day !== day()) {
    const base = await read(`spent:${slot}`)
    if (own.day !== day()) own = { day: day(), usd: base }
  }
  return own
}
export async function addSpend(usd: number) {
  const m = await ownTotal()
  m.usd += usd
  seen.usd += usd
  try {
    await cache().set(`${day()}:spent:${slot}`, m.usd, { ttl: DAY })
  } catch (e) {
    console.error("spend", e)
  }
}
async function spentToday() {
  if (Date.now() - seen.at > 4000) {
    const all = await Promise.all(Array.from({ length: SLOTS }, (_, i) => (i === slot ? ownTotal().then((m) => m.usd) : read(`spent:${i}`))))
    seen = { at: Date.now(), usd: all.reduce((a, b) => a + b, 0) }
  }
  return seen.usd
}

export type Who = { visitor: string; ip: string }

export async function whoIs(): Promise<Who> {
  const jar = await cookies()
  let visitor = jar.get("shiftyar_visitor")?.value
  if (!visitor || !/^[0-9a-f-]{36}$/.test(visitor)) {
    visitor = randomUUID()
    jar.set("shiftyar_visitor", visitor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 90 })
  }
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"
  return { visitor, ip: createHash("sha256").update(ip).digest("hex").slice(0, 16) }
}

/** Returns a Persian reason to refuse, or null and counts the request. */
export async function guard(who: Who, kind: "chat" | "sonnet" | "voice"): Promise<string | null> {
  const [mine, ip, spent] = await Promise.all([read(`${kind}:${who.visitor}`), read(`ip:${who.ip}`), spentToday()])
  if (spent >= LIMITS.dailyBudgetUsd) return "بودجه‌ی امروز شیفت‌یار برای همه تمام شده. فردا دوباره امتحان کن."
  const cap = kind === "voice" ? LIMITS.voicePerVisitor : kind === "sonnet" ? LIMITS.sonnetPerVisitor : LIMITS.messagesPerVisitor
  if (mine >= cap)
    return kind === "sonnet" ? "سهم امروزت با مدل Sonnet تمام شد. از کارت «مغز» مدل Haiku را انتخاب کن." : "سهم امروزت تمام شد. فردا دوباره امتحان کن."
  if (ip >= LIMITS.perIp) return "از این شبکه امروز درخواست خیلی زیادی آمده. فردا دوباره امتحان کن."
  await Promise.all([add(`${kind}:${who.visitor}`, 1), add(`ip:${who.ip}`, 1)])
  return null
}

