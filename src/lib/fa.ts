// Persian text helpers shared by the server and the page.

const FA = "۰۱۲۳۴۵۶۷۸۹"
export const fa = (v: string | number) => String(v).replace(/\d/g, (d) => FA[Number(d)])
export const toman = (n: number) => fa(Math.round(n).toLocaleString("en-US").replace(/,/g, "٬"))

/** One spelling for search and comparison: Persian ی/ک, plain digits, no diacritics, no half-spaces. */
export const norm = (s: string) =>
  s
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[أإآ]/g, "ا").replace(/ۀ/g, "ه")
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/[‌‏‎]/g, " ")
    .toLowerCase()

const ONES = ["", "یک", "دو", "سه", "چهار", "پنج", "شش", "هفت", "هشت", "نه", "ده", "یازده", "دوازده", "سیزده", "چهارده", "پونزده", "شونزده", "هفده", "هجده", "نوزده"]
const TENS = ["", "", "بیست", "سی", "چهل", "پنجاه", "شصت", "هفتاد", "هشتاد", "نود"]
const HUNDREDS = ["", "صد", "دویست", "سیصد", "چهارصد", "پونصد", "ششصد", "هفتصد", "هشتصد", "نهصد"]
function under1000(n: number): string {
  const parts = [HUNDREDS[Math.floor(n / 100)]]
  const r = n % 100
  if (r < 20) parts.push(ONES[r])
  else parts.push(TENS[Math.floor(r / 10)], ONES[r % 10])
  return parts.filter(Boolean).join(" و ")
}
export function numberWords(n: number): string {
  if (n === 0) return "صفر"
  const out: string[] = []
  for (const [size, name] of [[1e9, "میلیارد"], [1e6, "میلیون"], [1e3, "هزار"]] as const) {
    const q = Math.floor(n / size)
    if (q) out.push(size === 1e3 && q === 1 ? name : `${under1000(q)} ${name}`)
    n %= size
  }
  if (n) out.push(under1000(n))
  return out.join(" و ")
}

const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"]
/** «1405/09/23» as people say it: «23 آذر». */
export const dayName = (s: string) => s.replace(/1[34]\d\d[/-](\d{1,2})[/-](\d{1,2})/g, (all, m, d) => (MONTHS[m - 1] ? `${Number(d)} ${MONTHS[m - 1]}` : all))

/** Text made ready to be read aloud: numbers as words, booking codes spelled, dates and hours as people say them, no markdown. */
export function speakable(s: string): string {
  return dayName(s.replace(/[*_`#>]/g, "").replace(/[۰-۹]/g, (d) => String(FA.indexOf(d))))
    .replace(/1[34]\d\d-0*(\d{1,3})(?!\d)/g, "$1") // circular numbers: the year is noise to the ear
    .replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => (Number(m) ? `${Number(h)} و ${Number(m)} دقیقه` : String(Number(h))))
    .replace(/SA-?(\d{4})/gi, (_, d) => `اِس اِی ${numberWords(Number(d))}`)
    .replace(/(\d)[٬,](?=\d{3})/g, "$1")
    .replace(/(\d)[٫.](\d)/g, "$1 ممیز $2")
    .replace(/[٪%]/g, " درصد")
    .replace(/\d+/g, (d) => (d.length > 12 ? d : numberWords(Number(d))))
    .replace(/\s+/g, " ")
    .trim()
}
