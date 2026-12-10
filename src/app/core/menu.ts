/**
 * ملف الإعدادات الوحيد للمنيو.
 * عدّل الأسعار والأصناف ورسوم التوصيل وأرقام المحافظ من هنا فقط.
 * مفيش حاجة تانية محتاج تلمسها في الكومبوننتس.
 */

export const RESTAURANT = {
  name: 'بريسكي',
  address: 'المنوفية - تلا، أمام الساحة الشعبية',
  hours: 'يوميًا ١٢ ظهرًا - ٣ فجرًا',
  // أرقام الدليفري (من صفحة المطعم). الأرقام بالإنجليزي عشان زرار الاتصال.
  phones: ['01031900138', '01031900918'],
};

/** رسوم التوصيل بالجنيه. */
export const DELIVERY_FEE = 20;

/** طرق الدفع. wallet = رقم المحفظة/الحساب اللي هيظهر للعميل (حاليًا placeholder). */
export const PAYMENTS = [
  { id: 'cod', label: 'دفع عند الاستلام', hint: 'كاش للمندوب وقت التسليم', wallet: '' },
  { id: 'vodafone', label: 'فودافون كاش', hint: 'حوّل المبلغ وابعت إيصال التحويل', wallet: '01XXXXXXXXX' },
  { id: 'instapay', label: 'إنستاباي', hint: 'حوّل المبلغ وابعت إيصال التحويل', wallet: 'XXXX@instapay' },
] as const;

export type Item = { id: string; name: string; price: number; desc?: string; image?: string };
export type Category = { id: string; label: string; note?: string; cover?: string; items: Item[] };

export const CATEGORIES: Category[] = [
  {
    id: 'sandwiches', label: 'الساندوتشات', cover: 'img/sand.jpg',
    items: [
      { id: 's1', name: 'كفتة', price: 60, image: 'img/kofta.jpg' },
      { id: 's2', name: 'شيش', price: 75 },
      { id: 's3', name: 'طرب', price: 80 },
      { id: 's4', name: 'سجق مشوي', price: 75 },
      { id: 's5', name: 'سجق اسكندراني', price: 70 },
      { id: 's6', name: 'كبدة مشوي', price: 65 },
      { id: 's7', name: 'كبدة اسكندراني', price: 60 },
      { id: 's8', name: 'جريلد تشيكن', price: 80, image: 'img/chicken.jpg' },
      { id: 's9', name: 'كباب', price: 90, image: 'img/steak.jpg' },
      { id: 's10', name: 'ستيك', price: 90 },
    ],
  },
  {
    id: 'hawawshi', label: 'الحواوشي',
    items: [
      { id: 'h1', name: 'حواوشي كلاسيك', price: 85 },
      { id: 'h2', name: 'حواوشي مكس جبن', price: 105 },
      { id: 'h3', name: 'حواوشي كبير', price: 115 },
      { id: 'h4', name: 'حواوشي سجق', price: 125 },
      { id: 'h5', name: 'حواوشي سجق كبير', price: 135 },
      { id: 'h6', name: 'حواوشي تركي مدخن', price: 120 },
    ],
  },
  {
    id: 'meals', label: 'الوجبات', cover: 'img/hero.jpg',
    note: 'كل الوجبات بتتقدم مع ٢ عيش وسلطة خضراء وطحينة',
    items: [
      { id: 'm1', name: 'وجبة كفتة', price: 130, desc: 'أرز مع ٢ سيخ كفتة', image: 'img/plate2.jpg' },
      { id: 'm2', name: 'وجبة شيش', price: 160, desc: 'أرز مع ٦ قطع شيش', image: 'img/plate1.jpg' },
      { id: 'm3', name: 'وجبة جريلد تشيكن', price: 160, desc: 'أرز مع ٣ قطع تشيكن', image: 'img/plate1.jpg' },
      { id: 'm4', name: 'وجبة مكس جريل', price: 190, desc: 'أرز مع ٣ قطع شيش مع جريلد تشيكن مع ١ كفتة', image: 'img/plate2.jpg' },
    ],
  },
  {
    id: 'extras', label: 'الإضافات',
    items: [
      { id: 'e1', name: 'سلطة خضراء', price: 10 },
      { id: 'e2', name: 'سلطة طحينة', price: 15 },
      { id: 'e3', name: 'خيار مخلل', price: 10 },
      { id: 'e4', name: 'دقوس', price: 15 },
      { id: 'e5', name: 'صوص باربيكيو', price: 20 },
      { id: 'e6', name: 'صوص رانش', price: 20 },
      { id: 'e7', name: 'باكت فرايز', price: 30 },
      { id: 'e8', name: 'ويسكي حلال', price: 10 },
      { id: 'e9', name: 'في كولا', price: 25 },
      { id: 'e10', name: 'مياه', price: 10 },
      { id: 'e11', name: 'نبيذ حلال', price: 20 },
    ],
  },
];

/** بانر الرئيسية + العروض. أضف عرض جديد في المصفوفة وهيظهر لوحده. */
export const HERO = { tag: 'من منيو بريسكي', title: 'الاختيار صعب؟ هتختار انهي؟', sub: 'وجبات الأرز مع الجريل', image: 'img/hero.jpg', to: '/c/meals' };

/** سلايدر الرئيسية: زوّد أو غيّر الشرائح من هنا. */
export const SLIDES: { id: string; tag: string; title: string; sub: string; image: string; to: string }[] = [
  { id: 'sl1', tag: 'من منيو بريسكي', title: 'الاختيار صعب؟ هتختار انهي؟', sub: 'وجبات الأرز مع الجريل', image: 'img/hero.jpg', to: '/c/meals' },
  { id: 'sl2', tag: 'واكلين الجو', title: 'ساندوتشات مشوية طازجة', sub: 'تبدأ من ٦٠ ج', image: 'img/sand.jpg', to: '/c/sandwiches' },
  { id: 'sl3', tag: 'توصيل لكل تلا', title: 'طلبك يوصلك سخن', sub: 'رسوم التوصيل ٢٠ ج بس', image: 'img/plate1.jpg', to: '/c/meals' },
];

/** الأصناف اللي تظهر في الرئيسية تحت «الأكثر طلبًا» (اكتب ids من المنيو). */
export const POPULAR: (Item & { cat: string })[] = ['s1', 's8', 's9', 'h1', 'm1', 'm4']
  .map((id) => {
    for (const c of CATEGORIES) {
      const it = c.items.find((i) => i.id === id);
      if (it) return { ...it, cat: c.id };
    }
    return null;
  })
  .filter(Boolean) as (Item & { cat: string })[];
/** أصناف العروض: بتتضاف للسلة كصنف واحد بسعر العرض. */
export const OFFER_ITEMS: Item[] = [
  { id: 'of1', name: 'عرض كفتة كامل', price: 149, desc: 'وجبة كفتة + سلطة طحينة + في كولا', image: 'img/kofta.jpg' },
  { id: 'of2', name: 'عرض الشيش', price: 199, desc: 'وجبة شيش + باكت فرايز + سلطة طحينة + في كولا', image: 'img/plate1.jpg' },
  { id: 'of3', name: 'عرض مكس جريل', price: 229, desc: 'وجبة مكس جريل + باكت فرايز + سلطة طحينة + في كولا', image: 'img/plate2.jpg' },
  { id: 'of4', name: 'عرض الساندوتشات', price: 229, desc: '٣ ساندوتشات: كفتة وشيش وجريلد تشيكن + باكت فرايز + في كولا', image: 'img/sand.jpg' },
];

export type Offer = {
  id: string;
  tag: string;
  title: string;
  contents: string;
  image?: string;
  /** صنف العرض في السلة (بيحدد السعر النهائي). */
  itemId?: string;
  /** إجمالي الأصناف لو اشتريتها لوحدها، لعرض الوفر. */
  was?: number;
  /** سعر تقريبي زي «تبدأ من ٦٠ ج» للعروض اللي ملهاش سعر واحد. */
  priceNote?: string;
  to?: string;
};

/**
 * بانرات العروض في الرئيسية وصفحة العروض.
 * أي عرض بياخد itemId بيظهر بسعره من OFFER_ITEMS وزرار «اطلب الآن» بيضيفه للسلة كصنف واحد.
 */
export const OFFERS: Offer[] = [
  {
    id: 'of1',
    tag: 'وفر ٢١ ج',
    title: 'عرض كفتة كامل',
    contents: 'وجبة كفتة + سلطة طحينة + في كولا',
    image: 'img/kofta.jpg',
    itemId: 'of1',
    was: 170,
  },
  {
    id: 'of2',
    tag: 'وفر ٣١ ج',
    title: 'عرض الشيش',
    contents: 'وجبة شيش + باكت فرايز + سلطة طحينة + في كولا',
    image: 'img/plate1.jpg',
    itemId: 'of2',
    was: 230,
  },
  {
    id: 'of3',
    tag: 'وفر ٣١ ج',
    title: 'عرض مكس جريل',
    contents: 'وجبة مكس جريل + باكت فرايز + سلطة طحينة + في كولا',
    image: 'img/plate2.jpg',
    itemId: 'of3',
    was: 260,
  },
  {
    id: 'of4',
    tag: 'وفر ٤١ ج',
    title: 'عرض الساندوتشات',
    contents: '٣ ساندوتشات: كفتة وشيش وجريلد تشيكن + باكت فرايز + في كولا',
    image: 'img/sand.jpg',
    itemId: 'of4',
    was: 270,
  },
];

/** بيرجّع صنف من المنيو أو من العروض بالـ id. */
export function itemById(id: string): Item | undefined {
  for (const c of CATEGORIES) {
    const it = c.items.find((i) => i.id === id);
    if (it) return it;
  }
  return OFFER_ITEMS.find((i) => i.id === id);
}
