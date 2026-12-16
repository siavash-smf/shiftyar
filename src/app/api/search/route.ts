import { searchKnowledge } from "@/lib/knowledge"
import { guard, whoIs } from "@/lib/guards"
import { loadPack } from "@/lib/pack"
import { bad, searchBody } from "@/lib/request"

// Lets a visitor try the knowledge search by hand and see why each piece was chosen.
export async function POST(req: Request) {
  const parsed = searchBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return bad("یک عبارت کوتاه برای جستجو بنویس.")
  const { refusal } = await guard(await whoIs(), "voice")
  if (refusal) return bad(refusal, 429)
  return Response.json({ hits: await searchKnowledge(parsed.data.docs ?? loadPack().docs, parsed.data.query, 4) })
}
