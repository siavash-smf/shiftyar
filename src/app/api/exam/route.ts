import { CASES } from "@/lib/cases"
import { mostCaseCost, sitCase } from "@/lib/exam"
import { guard, whoIs } from "@/lib/guards"
import { bad, examBody, fullSetup } from "@/lib/request"

export const maxDuration = 120

export async function POST(req: Request) {
  const parsed = examBody.safeParse(await req.json().catch(() => null))
  const found = parsed.success && CASES.find((c) => c.id === parsed.data.id)
  if (!parsed.success || !found) return bad("این سؤال امتحان پیدا نشد یا تغییرهایت از اندازه‌ی مجاز بزرگ‌تر است.")
  // The exam always sits on Haiku: a full round on Sonnet costs about twenty times more.
  const setup = { ...fullSetup(parsed.data.setup), brain: "haiku" as const }
  const gate = await guard(await whoIs(), "chat", mostCaseCost(found, setup))
  if (gate.refusal !== null) return bad(gate.refusal, 429)
  try {
    return Response.json(await sitCase(found, setup, gate.hold.charge))
  } catch (e) {
    console.error("exam", e)
    return bad("این سؤال اجرا نشد. دوباره امتحان کن.", 500)
  } finally {
    await gate.hold.release()
  }
}
