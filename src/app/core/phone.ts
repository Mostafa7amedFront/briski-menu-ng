/** لينك واتساب بالصيغة الدولية: الأرقام المصرية 20 + الرقم من غير الصفر. */
export function waHref(phone: string): string {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20')) return 'https://wa.me/' + d;
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) return 'https://wa.me/20' + d;
  return 'https://wa.me/' + d;
}
