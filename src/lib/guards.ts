import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto"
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

// What this process counted today. The shared cache answers a moment late, so requests that arrive together are told
// apart here: the larger of the two numbers wins.
let mine = { day: "", n: new Map<string, number>() }
const today = () => {
  if (mine.day !== day() || mine.n.size > 50_000) mine = { day: day(), n: new Map() }
  return mine.n
}
const counted = async (key: string) => {
  const saved = await read(key)
  return () => Math.max(saved, today().get(key) ?? 0)
}
/** Counts at once in this process, then saves. */
async function add(key: string, now: number, by: number) {
  today().set(key, now + by)
  try {
    await cache().set(`${day()}:${key}`, now + by, { ttl: DAY })
  } catch (e) {
    console.error("counter", key, e)
  }
}

// The class budget must hold when forty people sit the exam at once, and one shared counter would lose most of those
// writes. So each server process keeps its own exact total and saves it in its own slot; the budget is the sum of the slots.
// Money is set aside before a run starts, so runs that overlap can see each other. `held` is that money.
const SLOTS = 24
const slot = Math.floor(Math.random() * SLOTS)
let own = { day: "", usd: 0 }
let held = 0
const heldByIp = new Map<string, number>()
let others = { at: 0, day: "", usd: 0 }
async function ownTotal() {
  if (own.day !== day()) {
    const base = await read(`spent:${slot}`)
    if (own.day !== day()) own = { day: day(), usd: base }
  }
  return own
}
// One write at a time, each with the newest total, so an older number never lands last.
let saving: Promise<void> = Promise.resolve()
const saveOwn = () =>
  (saving = saving.then(async () => {
    try {
      await cache().set(`${own.day}:spent:${slot}`, own.usd + held, { ttl: DAY })
    } catch (e) {
      console.error("spend", e)
    }
  }))
/** Spent today by everyone, plus what running requests have set aside. Returned as a function, so the last look is never stale. */
async function spentToday() {
  await ownTotal()
  if (Date.now() - others.at > 4000 || others.day !== day()) {
    const all = await Promise.all(Array.from({ length: SLOTS }, (_, i) => (i === slot ? 0 : read(`spent:${i}`))))
    others = { at: Date.now(), day: day(), usd: all.reduce((a, b) => a + b, 0) }
  }
  return () => others.usd + own.usd + held
}

/** Money set aside for one run. Charge what each step really cost, and always release at the end, also after a failure. */
export type Hold = { charge: (usd: number) => Promise<void>; release: () => Promise<void> }

function hold(ip: string, usd: number): Hold {
  let left = 0
  const change = (by: number) => {
    left += by
    held = Math.max(0, held + by)
    const h = (heldByIp.get(ip) ?? 0) + by
    if (h > 1e-9) heldByIp.set(ip, h)
    else heldByIp.delete(ip)
  }
  change(usd)
  void saveOwn()
  return {
    async charge(cost) {
      if (!(cost > 0)) return
      const [m, ipUsd] = await Promise.all([ownTotal(), counted(`usd:${ip}`)])
      m.usd += cost
      change(-Math.min(left, cost))
      await Promise.all([add(`usd:${ip}`, ipUsd(), cost), saveOwn()])
    },
    async release() {
      change(-left)
      await saveOwn()
    },
  }
}

export type Who = { visitor: string; ip: string }

// The visitor's id is signed, so nobody can make one up. The key comes from the Claude key: nothing more to set up, and
// every server process agrees on it.
const signKey = createHmac("sha256", process.env.ANTHROPIC_API_KEY || randomBytes(32)).update("shiftyar visitor cookie").digest()
const sign = (id: string) => createHmac("sha256", signKey).update(id).digest("hex")
function readVisitor(cookie: string | undefined): string | null {
  const m = cookie?.match(/^([0-9a-f-]{36})\.([0-9a-f]{64})$/)
  return m && timingSafeEqual(Buffer.from(m[2], "hex"), Buffer.from(sign(m[1]), "hex")) ? m[1] : null
}

export async function whoIs(): Promise<Who> {
  const jar = await cookies()
  let visitor = readVisitor(jar.get("shiftyar_visitor")?.value)
  if (!visitor) {
    visitor = randomUUID()
    jar.set("shiftyar_visitor", `${visitor}.${sign(visitor)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 90 })
  }
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"
  return { visitor, ip: createHash("sha256").update(ip).digest("hex").slice(0, 16) }
}

/**
 * Either a Persian reason to refuse, or a hold on `usd` dollars. The request is counted and the money set aside in one go,
 * with no waiting in between, so requests that arrive together cannot all pass on the same last dollar.
 * The last run that still fits may end a little over the budget; nothing starts after that.
 */
export async function guard(who: Who, kind: "chat" | "sonnet" | "voice", usd = 0): Promise<{ refusal: string } | { refusal: null; hold: Hold }> {
  const keys = { mine: `${kind}:${who.visitor}`, ip: `ip:${who.ip}`, ipKind: `ip-${kind}:${who.ip}` }
  const [mineNow, ipNow, ipKindNow, ipUsd, spent] = await Promise.all([counted(keys.mine), counted(keys.ip), counted(keys.ipKind), counted(`usd:${who.ip}`), spentToday()])
  const no = (refusal: string) => ({ refusal })
  const crowded = "از این شبکه امروز درخواست خیلی زیادی آمده. فردا دوباره امتحان کن."
  if (spent() >= LIMITS.dailyBudgetUsd) return no("بودجه‌ی امروز شیفت‌یار برای همه تمام شده. فردا دوباره امتحان کن.")
  const cap = kind === "voice" ? LIMITS.voicePerVisitor : kind === "sonnet" ? LIMITS.sonnetPerVisitor : LIMITS.messagesPerVisitor
  if (mineNow() >= cap)
    return no(kind === "sonnet" ? "سهم امروزت با مدل Sonnet تمام شد. از کارت «مغز» مدل Haiku را انتخاب کن." : "سهم امروزت تمام شد. فردا دوباره امتحان کن.")
  if (ipNow() >= LIMITS.perIp) return no(crowded)
  if (kind === "sonnet" && ipKindNow() >= LIMITS.sonnetPerIp) return no("سهم امروز این شبکه با مدل Sonnet تمام شد. از کارت «مغز» مدل Haiku را انتخاب کن.")
  if (kind === "voice" && ipKindNow() >= LIMITS.voicePerIp) return no(crowded)
  // Only on Vercel: there the address is real, and the site is open to everybody. On your own computer the whole budget is yours.
  if (usd > 0 && process.env.VERCEL && ipUsd() + (heldByIp.get(who.ip) ?? 0) >= LIMITS.dailyBudgetUsd * LIMITS.budgetSharePerIp) return no(crowded)
  const money = hold(who.ip, usd)
  await Promise.all([add(keys.mine, mineNow(), 1), add(keys.ip, ipNow(), 1), kind === "chat" ? null : add(keys.ipKind, ipKindNow(), 1)])
  return { refusal: null, hold: money }
}
