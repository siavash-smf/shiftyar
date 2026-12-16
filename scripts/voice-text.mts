// Voice turns: is the answer short, and does every amount in it come from a tool? npx tsx --env-file=.env.local scripts/voice-text.mts [rounds]
import { runAgent } from "../src/agent/run"
import { norm, speakable } from "../src/lib/fa"
import { fullSetup } from "../src/lib/request"
const ASKS = ["مسافر SA-1001 می‌خواد بلیتش رو کنسل کنه.", "مسافر SA-1002 می‌خواد کنسل کنه، چقدر بهش برمی‌گرده؟", "رزرو SA-1004 رو برام حساب کن.", "SA-1007 چی؟ اگه امروز کنسل کنه چقدر می‌گیره؟", "سلام، خوبی؟ چه کاری ازت برمیاد؟", "پرواز مسافر باطل شده، چی بهش بگم؟", "SA-1010 رو بررسی کن، جریمه‌ش چقدره؟", "SA-1007 بستری شده و می‌خواد کل پولش برگرده."]
let bad = 0, n = 0
for (let i = 0; i < Number(process.argv[2] ?? 1); i++)
  await Promise.all(ASKS.map(async (text) => {
    let seen = text
    const r = await runAgent({ setup: fullSetup({}), memory: { notes: [], prefs: [] }, history: [], text, spoken: true }, (e) => { if (e.t === "result") seen += ` ${e.line} ${JSON.stringify(e.data)}` })
    const plain = (s: string) => norm(s).replace(/(\d)[٬,.](?=\d{3})/g, "$1")
    const known = plain(seen)
    const lost = (plain(r.reply).match(/\d{5,}/g) ?? []).filter((x) => !known.includes(x))
    const words = r.reply.split(/\s+/).length
    const flag = lost.length || words > 40 || /[*#]|هزار|میلیون/.test(r.reply)
    n++; if (flag) bad++
    console.log(`\n${flag ? "!! " + lost.join() : "ok"} ${words}w ${(r.ms / 1000).toFixed(1)}s  ${text}\n  ${r.reply}\n  > ${speakable(r.reply)}`)
  }))
console.log(`\n${n - bad}/${n} clean`)
