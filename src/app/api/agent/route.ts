import { mostCost, runAgent } from "@/agent/run"
import { LIMITS } from "@/lib/config"
import { guard, whoIs } from "@/lib/guards"
import { agentBody, bad, fullSetup } from "@/lib/request"
import type { AgentEvent } from "@/lib/types"

export const maxDuration = 120

// One message to the agent. Every step of its loop is streamed back as a line of JSON, so the page can show it live.
export async function POST(req: Request) {
  const parsed = agentBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return bad("این پیام یا تغییرهایت از اندازه‌ی مجاز بزرگ‌تر است. کوتاه‌ترش کن.")
  const { text, spoken, memory } = parsed.data
  const setup = fullSetup(parsed.data.setup)
  const history = parsed.data.history.slice(-LIMITS.history)
  while (history[0]?.role === "assistant") history.shift()

  // When the visitor leaves, the run stops too.
  const left = new AbortController()
  const input = { setup, memory, history, text, spoken, signal: left.signal }
  const gate = await guard(await whoIs(), setup.brain === "sonnet" ? "sonnet" : "chat", mostCost(input))
  if (gate.refusal !== null) return bad(gate.refusal, 429)

  const enc = new TextEncoder()
  const body = new ReadableStream({
    async start(c) {
      const emit = (e: AgentEvent) => {
        if (!left.signal.aborted) c.enqueue(enc.encode(`${JSON.stringify(e)}\n`))
      }
      try {
        const out = await runAgent(input, emit, gate.hold.charge)
        emit({ t: "done", ...out, model: setup.brain })
      } catch (e) {
        if (!left.signal.aborted) console.error("agent", e)
        emit({ t: "error", message: "ارتباط با مغز ایجنت قطع شد. چند ثانیه‌ی دیگر دوباره بفرست." })
      } finally {
        await gate.hold.release()
      }
      if (!left.signal.aborted) c.close()
    },
    cancel() {
      left.abort()
    },
  })
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } })
}
