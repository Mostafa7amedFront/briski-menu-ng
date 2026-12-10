const AR = '٠١٢٣٤٥٦٧٨٩';
export const n = (v: number | string) => String(v).replace(/\d/g, (d) => AR[+d]);
export const egp = (v: number) => `${n(v)} ج`;
