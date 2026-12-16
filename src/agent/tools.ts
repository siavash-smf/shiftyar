import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod"
import * as z from "zod/v4"
import { NOW } from "@/lib/config"
import { dayName, fa, toman } from "@/lib/fa"
import { searchKnowledge } from "@/lib/knowledge"
import { loadPack } from "@/lib/pack"
import type { AgentEvent, Memory, Setup, ToolName } from "@/lib/types"

// Shiftyar's hands. There is deliberately no tool that sends a message or registers a refund.
export function toolsFor(setup: Setup, memory: Memory, emit: (e: AgentEvent) => void) {
  let n = 0
  // Every call is shown on the page: what was asked, what came back.
  const shown = async (name: ToolName, input: Record<string, unknown>, work: () => Promise<{ line: string; data: unknown; ok?: boolean }>) => {
    const id = `${name}-${++n}`
    emit({ t: "tool", id, name, input })
    const { line, data, ok = true } = await work()
    emit({ t: "result", id, name, ok, line, data })
    return JSON.stringify(data)
  }

  const all = {
    find_booking: betaZodTool({
      name: "find_booking",
      description: "Returns one booking by its code (SA- plus four digits), with the hours left until the flight at this moment. Use it whenever a booking code is given.",
      inputSchema: z.object({ code: z.string().describe("e.g. SA-1001") }),
      run: (input) =>
        shown("find_booking", input, async () => {
          const code = input.code.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^SA/, "SA-")
          const b = loadPack().bookings.find((x) => x.booking_code === code)
          if (!b) return { ok: false, line: `رزروی با کد ${code} پیدا نشد`, data: { found: false, code, message: "رزروی با این کد نیست. کد را دوباره چک کنید." } }
          // The Gregorian time is only for the subtraction. Seen by the model, its day can end up beside a Jalali month.
          const { flight_datetime: _gregorian, ...rest } = b
          const hours = (Date.parse(b.flight_datetime) - NOW.getTime()) / 3600_000
          const left = hours < 0 ? "پرواز انجام شده" : `${fa(Math.round(hours))} ساعت تا پرواز`
          return { line: `${b.airline}، ${b.fare_type}، ${left}`, data: { found: true, ...rest, flight_day: fa(dayName(b.flight_date_jalali)), hours_to_flight: Math.round(hours * 10) / 10, flight_departed: hours < 0 } }
        }),
    }),
    search_knowledge: betaZodTool({
      name: "search_knowledge",
      description: "Searches the team's airline penalty tables, circulars and FAQ. Returns the best passages with file name and date. Check the airline named in each title. When two passages about the same airline disagree, the newer date wins.",
      inputSchema: z.object({ query: z.string().min(2).describe("A short Persian search phrase, e.g. «جدول جریمه سپیدبال سیستمی»") }),
      run: (input) =>
        shown("search_knowledge", input, async () => {
          const hits = await searchKnowledge(setup.docs, input.query)
          return {
            ok: hits.length > 0,
            line: hits.length ? `${fa(hits.length)} تکه پیدا شد؛ اولی: ${hits[0].title.slice(0, 60)}` : "چیزی در دانش پیدا نشد",
            data: hits.map((h) => ({ file: h.doc, title: h.title, date: h.date, score: Math.round(h.score * 100) / 100, text: h.text })),
          }
        }),
    }),
    calc_penalty: betaZodTool({
      name: "calc_penalty",
      description: "Computes penalty, fee and refund in toman. Percent and fee must come from the knowledge passages. Always use this instead of calculating yourself.",
      inputSchema: z.object({
        price_per_ticket: z.number().nonnegative(),
        passengers: z.number().int().positive(),
        penalty_percent: z.number().min(0).max(100),
        fee_per_ticket: z.number().nonnegative(),
      }),
      run: (input) =>
        shown("calc_penalty", input, async () => {
          const total = input.price_per_ticket * input.passengers
          const penalty = Math.round((total * input.penalty_percent) / 100)
          const left = total - penalty
          const fee = left === 0 ? 0 : Math.min(left, input.fee_per_ticket * input.passengers)
          const refund = left - fee
          return {
            line: `جریمه ${toman(penalty)}، کارمزد ${toman(fee)}، برگشتی ${toman(refund)} تومان`,
            data: { ...(input.fee_per_ticket === 0 && left > 0 ? { warning: "کارمزد صفر داده شده. فقط در لغو از طرف ایرلاین درست است؛ وگرنه کارمزد سفرآسا را در دانش پیدا کن و دوباره حساب کن." } : {}), total, penalty, fee, refund, formatted: { total: toman(total), penalty: toman(penalty), fee: toman(fee), refund: toman(refund) } },
          }
        }),
    }),
    shift_notes: betaZodTool({
      name: "shift_notes",
      description:
        "The shift's memory. action=list reads open cases and Negar's preferences; add writes an open case; close closes one by booking code; save_preference keeps a lasting preference of Negar. Never write a passenger's name or phone number.",
      inputSchema: z.object({
        action: z.enum(["list", "add", "close", "save_preference"]),
        code: z.string().optional().describe("Booking code, for add and close"),
        topic: z.string().optional().describe("Short Persian topic, for add"),
        label: z.enum(["منتظر مسافر", "منتظر سرپرست", "استثنا – منتظر سرپرست"]).optional(),
        next: z.string().optional().describe("Next step, for add"),
        preference: z.string().optional(),
      }),
      run: (input) =>
        shown("shift_notes", input, async () => {
          if (input.action === "add") {
            const note = { id: crypto.randomUUID(), code: input.code ?? "بدون کد", topic: input.topic ?? "", label: input.label ?? "منتظر مسافر", next: input.next ?? "", at: fa("10:00") }
            memory.notes = [...memory.notes.filter((x) => x.code !== note.code), note].slice(-30)
            emit({ t: "memory", memory: structuredClone(memory), line: `${note.code}: ${note.label}` })
            return { line: `یادداشت شد: ${note.code}، ${note.label}`, data: { saved: note } }
          }
          if (input.action === "close") {
            const had = memory.notes.some((x) => x.code === input.code)
            memory.notes = memory.notes.filter((x) => x.code !== input.code)
            emit({ t: "memory", memory: structuredClone(memory), line: `${input.code} بسته شد` })
            return { ok: had, line: had ? `پرونده‌ی ${input.code} بسته شد` : "چنین پرونده‌ای باز نبود", data: { closed: had } }
          }
          if (input.action === "save_preference" && input.preference) {
            memory.prefs = [...memory.prefs, input.preference.slice(0, 200)].slice(-10)
            emit({ t: "memory", memory: structuredClone(memory), line: input.preference })
            return { line: `ترجیح نگار یادداشت شد`, data: { saved: input.preference } }
          }
          return { line: memory.notes.length ? `${fa(memory.notes.length)} پرونده‌ی باز` : "پرونده‌ی بازی نیست", data: { open_cases: memory.notes, preferences: memory.prefs } }
        }),
    }),
    load_skill: betaZodTool({
      name: "load_skill",
      description: "Loads the full recipe of one skill. Call it before doing work that matches a skill's description, then follow it.",
      inputSchema: z.object({ name: z.string() }),
      run: (input) =>
        shown("load_skill", input, async () => {
          const s = setup.skills.find((x) => x.name === input.name)
          return s ? { line: `اسکیل ${s.name} باز شد`, data: { name: s.name, recipe: s.body } } : { ok: false, line: "چنین اسکیلی نیست", data: { error: "not found" } }
        }),
    }),
  }
  return (Object.keys(all) as ToolName[]).filter((k) => !setup.toolsOff.includes(k)).map((k) => all[k])
}
