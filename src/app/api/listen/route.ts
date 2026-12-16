import { ThinkingLevel } from "@google/genai"
import { gemini } from "@/lib/gemini"
import { guard, whoIs } from "@/lib/guards"
import { bad } from "@/lib/request"

export const maxDuration = 60

// Ears: a short WAV recording in, Persian text out.
export async function POST(req: Request) {
  const audio = Buffer.from(await req.arrayBuffer())
  if (audio.length < 4000 || audio.length > 2_500_000) return bad("صدا خیلی کوتاه یا خیلی بلند بود. دوباره بگو.")
  const { refusal } = await guard(await whoIs(), "voice")
  if (refusal) return bad(refusal, 429)
  try {
    const r = await gemini().models.generateContent({
      model: "gemini-3.8-flash",
      config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }, // writing down speech needs no reasoning; it only adds seconds
      contents: [{ role: "user", parts: [
        { inlineData: { mimeType: "audio/wav", data: audio.toString("base64") } },
        { text: "Transcribe this Persian speech, spoken by a flight-refund support agent. Booking codes are «SA-» plus four digits: whenever she says «اس ای» with a number, or a number between 1000 and 1099 as a booking, write it as SA-1002 in Latin. Spell «بلیت» with ت. Airlines: سپیدبال، درنا، نیلوفر. Output only the transcript. If there is no intelligible speech, output exactly NO_SPEECH." },
      ] }],
    })
    const text = (r.text ?? "").trim()
    return Response.json({ text: /NO_SPEECH/.test(text) ? "" : text.slice(0, 1200) })
  } catch (e) {
    console.error("listen", e)
    return bad("صدایت به متن تبدیل نشد. دوباره بگو یا بنویس.", 502)
  }
}
