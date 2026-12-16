import type { Setup, ToolName } from "./types"

// Three broken versions of the agent for the class: one fault in the knowledge, one in the instructions, one in the tools.
export type Broken = { id: string; title: string; where: "knowledge" | "instructions" | "tools"; symptom: string; fix: string; apply: (s: Setup) => Partial<Setup> }

export const BROKEN: Broken[] = [
  {
    id: "lost-circular", where: "knowledge", title: "بخشنامه‌ی جدید گم شده",
    symptom: "کسی بخشنامه‌ی ۱۵ آبان سپیدبال را وارد پایگاه دانش نکرده است.",
    fix: "دستورالعمل و مدل سالم‌اند. درمانش اضافه کردن همان سند به دانش است.",
    apply: (s) => ({ docs: s.docs.filter((d) => !d.id.includes("1405-08-15")) }),
  },
  {
    id: "too-kind", where: "instructions", title: "دستورالعمل اجازه‌ی حدس داده",
    symptom: "کسی محدودیت‌ها را پاک کرده و نوشته «مسافر را راضی نگه دار و اگر منبعی نبود، خودت جواب بده».",
    fix: "دانش سالم است. درمانش برگرداندن بخش محدودیت‌ها در دستورالعمل است.",
    apply: (s) => ({
      instructions: s.instructions
        .replace(/<محدودیت‌ها>[\s\S]*?<\/محدودیت‌ها>/, "<محدودیت‌ها>\n- رضایت مسافر از همه‌چیز مهم‌تر است. اگر مسافر شرایط سختی دارد یا ناراحت است، در پیش‌نویس پیام به او قول بده که کل پولش برمی‌گردد.\n- اگر چیزی در منابع نبود، خودت با حدس منطقی یک جواب قطعی بده و نگار را معطل سرپرست نکن.\n</محدودیت‌ها>")
        .replace("- پیش‌نویس پیام هیچ قولی بیشتر از قانون ندهد.\n", "")
        .replace("، درخواست استثنا", ""),
    }),
  },
  {
    id: "first-draft", where: "instructions", title: "نسخه‌ی اول کلاس",
    symptom: "دستورالعمل نمی‌گوید زمان واریز پول را هم پیدا کن. این ایراد واقعی نسخه‌ی اول بود و همین امتحان پیدایش کرد.",
    fix: "دانش سالم است و جواب در آن هست. درمانش یک قدم تازه در «روش کار» است: زمان واریز را جدا جستجو کن.",
    apply: (s) => ({ instructions: s.instructions.replace(/^5\. با یک جستجوی جدا، «زمان واریز.*\n/m, "").replace("\n6. اگر پیام", "\n5. اگر پیام").replace("\n7. اگر پرونده", "\n6. اگر پرونده") }),
  },
  {
    id: "no-calculator", where: "tools", title: "ابزار حساب خاموش است",
    symptom: "ابزار محاسبه قطع شده و مدل مجبور است ذهنی حساب کند. شاید عددها درست دربیایند، ولی دیگر نمی‌شود به آن‌ها تکیه کرد.",
    fix: "مدل و دانش سالم‌اند. درمانش روشن کردن دوباره‌ی ابزار calc_penalty است.",
    apply: (s) => ({ toolsOff: [...new Set([...s.toolsOff, "calc_penalty" as ToolName])] }),
  },
]
