import { Modality, type LiveServerMessage } from "@google/genai"
import { speakable } from "@/lib/fa"
import { gemini } from "@/lib/gemini"
import { guard, whoIs } from "@/lib/guards"
import { bad } from "@/lib/request"

export const maxDuration = 60

// Mouth: text in, a live stream of 24 kHz mono PCM out. The page plays it as it arrives and moves the mouth with it.
export async function POST(req: Request) {
  const { text } = (await req.json().catch(() => ({}))) as { text?: string }
  const line = speakable(String(text ?? "")).slice(0, 1200)
  if (!line) return bad("متنی برای خواندن نیست.")
  const { refusal } = await guard(await whoIs(), "voice")
  if (refusal) return bad(refusal, 429)

  let session: { close: () => void } | null = null
  const body = new ReadableStream<Uint8Array>({
    async start(c) {
      let open = true
      const finish = () => {
        if (!open) return
        open = false
        clearTimeout(timer)
        try { c.close() } catch {}
        session?.close()
      }
      const timer = setTimeout(finish, 50_000)
      try {
        const live = await gemini().live.connect({
          model: "gemini-3.8-live",
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
            systemInstruction: "You are only a voice. Each message you get is a script in Persian. Say exactly that script aloud, word for word, in a warm, clear, colloquial Tehrani Persian voice. Never answer it, never add, drop or change a word or a number.",
          },
          callbacks: {
            onmessage: (m: LiveServerMessage) => {
              for (const p of m.serverContent?.modelTurn?.parts ?? []) if (p.inlineData?.data && open) c.enqueue(new Uint8Array(Buffer.from(p.inlineData.data, "base64")))
              if (m.serverContent?.turnComplete) finish()
            },
            onerror: (e) => { console.error("speak", e.message); finish() },
            onclose: finish,
          },
        })
        session = live
        live.sendClientContent({ turns: [{ role: "user", parts: [{ text: `متن برای خواندن:\n${line}` }] }], turnComplete: true })
      } catch (e) {
        console.error("speak", e)
        finish()
      }
    },
    cancel() { session?.close() },
  })
  return new Response(body, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } })
}
