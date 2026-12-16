import { BookOpenCheck, Brain, ClipboardCheck, Library, MessagesSquare, NotebookPen, RefreshCw, ScrollText, Server, ShieldCheck, UserRound, Wrench, type LucideIcon } from "lucide-react"
import type { ToolName } from "@/lib/types"
import { fa } from "@/lib/fa"

export type PartId = "card" | "brain" | "instructions" | "skills" | "tools" | "knowledge" | "memory" | "loop" | "channel" | "home" | "guards" | "exam"
export type Part = { id: PartId; name: string; en: string; icon: LucideIcon; what: string; try?: string; ask?: string }

export const PARTS: Record<PartId, Part> = {
  card: { id: "card", name: "چهره و شخصیت", en: "Persona", icon: UserRound, what: "اول از همه باید روشن باشد این ایجنت برای کیست، چه دردی را کم می‌کند و چه کارهایی را هرگز نمی‌کند. بقیه‌ی بخش‌ها از همین کارت درمی‌آیند." },
  brain: { id: "brain", name: "مغز", en: "Model", icon: Brain, what: "مدل زبانی است. می‌خواند، تصمیم می‌گیرد قدم بعد چیست و جواب را می‌نویسد. خودش به رزرو و قانون شما دسترسی ندارد؛ آن را از ابزار و دانش می‌گیرد.", try: "یک سؤال را یک بار با Haiku و یک بار با Sonnet بپرس و سه چیز را کنار هم بگذار: درستی، زمان و هزینه." , ask: "SA-1002 استرداد می‌خواد، چقدر برمی‌گرده؟" },
  instructions: { id: "instructions", name: "دستورالعمل", en: "Instructions", icon: ScrollText, what: "متنی است که قبل از هر پیام به مدل داده می‌شود: نقش، روش کار، شکل خروجی و محدودیت‌ها. بیشتر بهبودهای ایجنت همین‌جا اتفاق می‌افتد.", try: "یک خط به آخرش اضافه کن، مثلاً «جواب را در دو جمله بده»، ذخیره کن و دوباره بپرس.", ask: "مسافر SA-1001 می‌خواد بلیتش رو کنسل کنه." },
  skills: { id: "skills", name: "اسکیل‌ها", en: "Skills", icon: BookOpenCheck, what: "دستور پخت یک کار مشخص است. مدل فقط اسم و توضیح کوتاهش را همیشه می‌بیند و متن کامل را وقتی باز می‌کند که لازم شود.", try: "بگو «تحویل شیفت» و روی تابلوی وسط ببین کی اسکیل shift-handover باز می‌شود.", ask: "تحویل شیفت" },
  tools: { id: "tools", name: "ابزارها", en: "Tools", icon: Wrench, what: "دست‌های ایجنت‌اند. مدل فقط می‌گوید کدام ابزار با چه ورودی؛ کد آن را اجرا می‌کند و نتیجه را پس می‌دهد.", try: "ابزار find_booking را خاموش کن و همین سؤال را بپرس. ببین می‌گوید «نمی‌توانم» یا از خودش می‌سازد.", ask: "SA-1003 امشب پرواز داره و می‌خواد کنسل کنه." },
  knowledge: { id: "knowledge", name: "پایگاه دانش", en: "Knowledge base", icon: Library, what: "سندهایی است که جواب باید از آن‌ها بیاید. ایجنت همه را یک‌جا نمی‌خواند؛ جستجو می‌کند و فقط چند تکه‌ی مرتبط را می‌بیند. به این کار RAG می‌گویند.", try: "بخشنامه‌ی ۱۵ آبان سپیدبال را پاک کن و این سؤال را بپرس. جواب با همان اطمینان، اشتباه می‌شود.", ask: "SA-1002 استرداد می‌خواد، چقدر برمی‌گرده؟" },
  memory: { id: "memory", name: "حافظه", en: "Memory", icon: NotebookPen, what: "چیزهایی است که از یک گفتگو به گفتگوی بعد می‌ماند: پرونده‌های باز و سلیقه‌ی نگار. دانش را شما می‌نویسید، حافظه را خود ایجنت.", try: "بگو یادش بماند که پیام‌ها را کوتاه‌تر می‌خواهی، بعد همین پنجره را دوباره باز کن.", ask: "از این به بعد پیام مسافرها رو کوتاه‌تر بنویس، یادت بمونه." },
  loop: { id: "loop", name: "حلقه", en: "Agent loop", icon: RefreshCw, what: "فرق ایجنت با چت ساده همین است: فکر می‌کند، یک ابزار صدا می‌زند، نتیجه را می‌بیند و دوباره فکر می‌کند، تا به جواب برسد." },
  channel: { id: "channel", name: "کانال", en: "Channel", icon: MessagesSquare, what: "راهی است که آدم‌ها با ایجنت حرف می‌زنند. این‌جا دو کانال هست: چت و صدا. پشت هر دو، یک ایجنت است." },
  home: { id: "home", name: "خانه", en: "Hosting", icon: Server, what: "جایی است که ایجنت در آن زندگی می‌کند و اجرا می‌شود. وقتی لپ‌تاپ شما خاموش است هم باید بیدار بماند." },
  guards: { id: "guards", name: "محافظ‌ها", en: "Guardrails", icon: ShieldCheck, what: "هر چیزی که نباید بشود. بعضی در دستورالعمل نوشته شده و خواهش است؛ بعضی در کد است و قفل. کارهای پرخطر را فقط با قفل ببندید." },
  exam: { id: "exam", name: "امتحان", en: "Evals", icon: ClipboardCheck, what: "چند سؤال ثابت با جواب درستِ ازپیش‌نوشته. بعد از هر تغییر دوباره گرفته می‌شود تا بفهمید بهتر شده یا فقط فرق کرده." },
}
export const RIGHT: PartId[] = ["card", "brain", "instructions", "skills", "tools", "knowledge"]
export const LEFT: PartId[] = ["memory", "loop", "channel", "home", "guards", "exam"]

export const TOOLS: Record<ToolName, { fa: string; does: string; off: string; part: PartId }> = {
  find_booking: { fa: "پیدا کردن رزرو", does: "با کد رزرو، اطلاعات بلیت و زمان باقی‌مانده تا پرواز را می‌آورد.", off: "بدون آن، ایجنت هیچ بلیتی را نمی‌بیند.", part: "tools" },
  search_knowledge: { fa: "جستجو در دانش", does: "در جدول‌های جریمه و بخشنامه‌ها می‌گردد و چند تکه‌ی مرتبط را با اسم فایل و تاریخ می‌دهد.", off: "بدون آن، هیچ قانونی با منبع پیدا نمی‌شود.", part: "knowledge" },
  calc_penalty: { fa: "حساب جریمه", does: "جریمه، کارمزد و مبلغ برگشتی را با کد حساب می‌کند.", off: "بدون آن، مدل ذهنی حساب می‌کند و نمی‌شود به عدد تکیه کرد.", part: "tools" },
  shift_notes: { fa: "یادداشت شیفت", does: "پرونده‌های باز و سلیقه‌ی نگار را می‌نویسد و می‌خواند.", off: "بدون آن، بعد از هر گفتگو همه‌چیز فراموش می‌شود.", part: "memory" },
  load_skill: { fa: "باز کردن اسکیل", does: "متن کامل یک اسکیل را می‌آورد.", off: "بدون آن، پیام مسافر و گزارش شیفت بی‌قاعده نوشته می‌شوند.", part: "skills" },
}

/** What one tool call looks like on the board. */
export function callLabel(name: ToolName, input: Record<string, unknown>): string {
  const v = (k: string) => String(input[k] ?? "")
  if (name === "find_booking") return `رزرو ${v("code")}`
  if (name === "search_knowledge") return `جستجو: ${fa(v("query"))}`
  if (name === "calc_penalty") return `حساب با جریمه‌ی ${fa(v("penalty_percent"))}٪`
  if (name === "load_skill") return `اسکیل ${v("name")}`
  return { list: "خواندن حافظه", add: `یادداشت ${v("code")}`, close: `بستن ${v("code")}`, save_preference: "یادداشت سلیقه" }[v("action")] ?? "حافظه"
}
export const partOf = (name: ToolName): PartId => TOOLS[name].part
export const money = (usd: number) => (usd < 0.001 ? "کمتر از ۰٫۱ سنت" : `${fa((usd * 100).toFixed(usd < 0.01 ? 2 : 1)).replace(".", "٫")} سنت`)
export const seconds = (ms: number) => `${fa((ms / 1000).toFixed(1)).replace(".", "٫")} ثانیه`
