import { runAgent } from "@/agent/run"
import { LIMITS } from "@/lib/config"
import { addSpend, guard, whoIs } from "@/lib/guards"
import { agentBody, bad, fullSetup } from "@/lib/request"
import type { AgentEvent } from "@/lib/types"

export const maxDuration = 120

// One message to the agent. Every step of its loop is streamed back as a line of JSON, so the page can show it live.
export async function POST(req: Request) {
  const parsed = agentBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return bad("این پیام یا تغییرهایت از اندازه‌ی مجاز بزرگ‌تر است. کوتاه‌ترش کن.")
  const { text, spoken, memory } = parsed.data
  const setup = fullSetup(parsed.data.setup)
  const refusal = await guard(await whoIs(), setup.brain === "sonnet" ? "sonnet" : "chat")
  if (refusal) return bad(refusal, 429)

  const history = parsed.data.history.slice(-LIMITS.history)
  while (history[0]?.role === "assistant") history.shift()

  const enc = new TextEncoder()
  const body = new ReadableStream({
    async start(c) {
      const emit = (e: AgentEvent) => c.enqueue(enc.encode(`${JSON.stringify(e)}\n`))
      try {
        const out = await runAgent({ setup, memory, history, text, spoken }, emit)
        await addSpend(out.costUsd)
        emit({ t: "done", ...out, model: setup.brain })
      } catch (e) {
        console.error("agent", e)
        emit({ t: "error", message: "ارتباط با مغز ایجنت قطع شد. چند ثانیه‌ی دیگر دوباره بفرست." })
      }
      c.close()
    },
  })
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } })
}
