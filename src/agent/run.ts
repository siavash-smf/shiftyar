import Anthropic from "@anthropic-ai/sdk"
import { BRAINS, LIMITS, NOW_FA, env } from "@/lib/config"
import type { AgentEvent, Memory, Setup, Turn } from "@/lib/types"
import { toolsFor } from "./tools"

let client: Anthropic | null = null
export const claude = () => (client ??= new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") }))

export type RunInput = { setup: Setup; memory: Memory; history: Turn[]; text: string; spoken: boolean; signal?: AbortSignal }

// One answer for both ear and eye: what is read aloud is exactly what is shown. Two separate texts drifted apart, once even in the amount.
const VOICE_RULE = `کانال این پیام صداست: نگار گوش می‌دهد و همین متن هم‌زمان کلمه‌به‌کلمه برایش خوانده و روی صفحه نشان داده می‌شود. پس شکل خروجی معمول را این بار کنار بگذار و فقط یک جواب گفتاری بنویس.
کار را مثل همیشه کامل انجام بده: رزرو، دانش و محاسبه با ابزار. فقط جواب آخر کوتاه است.
جواب: یک یا دو جمله‌ی کوتاه، روی هم حداکثر ۲۵ کلمه، محاوره‌ای تهرانی، مثل همکاری که حرف می‌زند. اول نتیجه، بعد فقط مهم‌ترین دلیل. زمان واریز، روش پرداخت و ریز کسرها را فقط وقتی بگو که پرسیده باشد.
مبلغ‌ها را با رقم و عیناً از نتیجه‌ی ابزار بنویس. بدون تیتر، فهرست، ستاره، پیش‌نویس پیام، یادداشت داخلی، شماره‌ی بخشنامه و اسم فایل. اسم ماه را خودت حساب نکن: روز پرواز را عیناً از flight_day بردار و تاریخ بخشنامه را نگو؛ «بخشنامه‌ی جدید» کافی است.
نمونه: ۲٬۱۱۰٬۰۰۰ تومن بهش برمی‌گرده. ۱۰ درصد جریمه داره، چون بیشتر از سه روز مونده به پروازش.`

export function costOf(setup: Setup, u: { input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null }) {
  const p = BRAINS[setup.brain]
  return ((u.input_tokens ?? 0) * p.input + (u.output_tokens ?? 0) * p.output + (u.cache_read_input_tokens ?? 0) * p.cacheRead + (u.cache_creation_input_tokens ?? 0) * p.cacheWrite) / 1e6
}

/** Roughly the most one run can cost, to set aside before it starts: every step at full length, one token per letter. */
export function mostCost({ setup, memory, history, text }: RunInput) {
  const p = BRAINS[setup.brain]
  const letters = setup.instructions.length + text.length + JSON.stringify([setup.skills.map((s) => s.name + s.description), memory.prefs, history]).length
  return (LIMITS.maxSteps * (letters * p.input + LIMITS.maxTokens * p.output)) / 1e6
}

/** The loop: think, call a tool, look at the result, think again, until there is an answer. */
export async function runAgent(input: RunInput, emit: (e: AgentEvent) => void, onCost: (usd: number) => Promise<void> = async () => {}): Promise<{ reply: string; costUsd: number; ms: number; steps: number }> {
  const t0 = Date.now()
  const { setup, memory } = input
  const brain = BRAINS[setup.brain]
  const skills = setup.skills.map((s) => `- ${s.name}: ${s.description}`).join("\n")
  const context = [
    memory.prefs.length ? `ترجیحات نگار از حافظه:\n${memory.prefs.map((p) => `- ${p}`).join("\n")}` : "",
    input.spoken ? VOICE_RULE : "کانال این پیام چت متنی است.",
  ].filter(Boolean).join("\n\n")

  const runner = claude().beta.messages.toolRunner({
    model: brain.id,
    max_tokens: LIMITS.maxTokens,
    system: [{ type: "text", text: `${setup.instructions}\n\n<الان>${NOW_FA}</الان>\n\n<اسکیل‌ها>\nمتن کامل هر اسکیل را با load_skill بخوان.\n${skills}\n</اسکیل‌ها>`, cache_control: { type: "ephemeral" } }],
    tools: toolsFor(setup, memory, emit),
    messages: [...input.history.map((h) => ({ role: h.role, content: h.text })), { role: "user" as const, content: input.text }, { role: "system" as const, content: context }],
    output_config: { effort: "low" },
    max_iterations: LIMITS.maxSteps,
    stream: true,
    ...(brain.fallback ? { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const } : {}),
  }, { signal: input.signal })

  let steps = 0
  let costUsd = 0
  let raw = ""
  let refused = false
  for await (const stream of runner) {
    emit({ t: "think", step: ++steps })
    raw = ""
    // A step is charged as soon as it ends. If it breaks halfway, its answer is still billed but its length is unknown: charge the most.
    let cost = 0
    try {
      for await (const ev of stream) {
        if (ev.type === "message_start") cost = costOf(setup, { ...ev.message.usage, output_tokens: LIMITS.maxTokens })
        if (ev.type !== "content_block_delta" || ev.delta.type !== "text_delta") continue
        raw += ev.delta.text
        emit({ t: "text", delta: ev.delta.text })
      }
      const message = await stream.finalMessage()
      cost = costOf(setup, message.usage)
      refused = message.stop_reason === "refusal"
    } finally {
      costUsd += cost
      await onCost(cost)
    }
  }

  const reply = refused
    ? "این درخواست را نمی‌توانم جواب بدهم. یک سؤال درباره‌ی استرداد یا یک کد رزرو بفرست."
    : raw.trim() || "به جواب نرسیدم: تعداد قدم‌های حلقه تمام شد. سؤال را کوتاه‌تر بپرس یا ابزارهای خاموش را روشن کن."
  return { reply, costUsd, ms: Date.now() - t0, steps }
}
