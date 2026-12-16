// Does the voice say what it was given? Speaks test lines through a running server, writes down what is heard, prints both.
import { ThinkingLevel } from "@google/genai"
import { gemini } from "../src/lib/gemini"
const base = process.argv[2] ?? "http://localhost:3920"
const LINES = [
  "۱٬۹۵۰٬۰۰۰ تومن بهش برمی‌گرده. جریمه‌ی نیلوفر ۲۰ درصد یعنی ۵۰۰٬۰۰۰ تومن، چون هنوز بیشتر از سه روز تا پرواز ۲۵ آذر مونده، و کارمزد ۵۰٬۰۰۰ تومن. پول ظرف ۳ تا ۷ روز کاری به کارت بانکیش واریز می‌شه.",
  "دو میلیون و صد و ده هزار تومن بهش برمی‌گرده. ده درصد جریمه داره، چون بیشتر از سه روز مونده به پروازش.",
  "کد رزروش رو بهم بگو تا حساب کنم.",
  "سلام نگار! چه کمکی از دستم برمیاد؟",
  "این رو باید سرپرست تأیید کنه. می‌خوای درخواستش رو ثبت کنم؟",
  "نه، این بلیت استرداد نداره، چون پروازش رفته.",
  "مطمئن نیستم. توی سندها چیزی درباره‌ش پیدا نکردم، از سرپرستت بپرس.",
  "اول بگو مسافر خودش کنسل کرده یا پرواز باطل شده؟",
]
function wav(pcm: Buffer) {
  const h = Buffer.alloc(44)
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}
for (const text of LINES) for (let i = 0; i < Number(process.argv[3] ?? 2); i++) {
  const t = Date.now()
  const r = await fetch(`${base}/api/speak`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) })
  let first = 0; const parts: Uint8Array[] = []
  for await (const c of r.body as any) { first ||= Date.now() - t; parts.push(c) }
  const pcm = Buffer.concat(parts)
  const g = await gemini().models.generateContent({ model: "gemini-3.8-flash", config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }, contents: [{ role: "user", parts: [{ inlineData: { mimeType: "audio/wav", data: wav(pcm).toString("base64") } }, { text: "Transcribe this Persian audio exactly, word for word. Output only the transcript." }] }] })
  console.log(`\nمتن:   ${text}\nشنیده: ${(g.text ?? "").trim()}\n(${r.status}, first ${first}ms, ${(pcm.length / 48000).toFixed(1)}s)`)
}
