/** أرقام إنجليزية دايماً (0-9) مهما كان مصدر الرقم. */
const AR = '٠١٢٣٤٥٦٧٨٩';
export const n = (v: number | string): string =>
  String(v ?? '').replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));

/** السعر بالجنيه. */
export const egp = (v: number): string => `${n(Math.round(Number(v) || 0))} ج.م`;

/** حجم خط السعر حسب طول الرقم — بيحافظ على السعر في سطر واحد مهما كبر. */
export const egpCls = (v: number) => {
  const L = egp(v).length;
  return L >= 7 ? 'p3' : L === 6 ? 'p2' : 'p1';
};

/** جمع عربي صح حسب العدد: 1 / 2 / 3-10 / 11+ */
export function pl(v: number, one: string, two: string, few: string, many: string): string {
  const k = Math.abs(Math.round(Number(v) || 0));
  if (k === 1) return one;
  if (k === 2) return two;
  if (k >= 3 && k <= 10) return few;
  return many;
}
