/**
 * بيانات العرض بس (سلايدر، عروض، باكدجات) — مفيش أي منتج أو سعر أو إعداد هنا.
 * المنتجات والأقسام والأسعار والإعدادات كلها بتتقرأ من قاعدة البيانات في Store.
 */

export type Item = {
  id: string;
  name: string;
  price: number;
  desc?: string;
  image?: string;
  /** السعر قبل الخصم */
  oldPrice?: number;
  discountPct?: number;
};
export type Category = { id: string; label: string; note?: string; cover?: string; items: Item[] };

export type Bundle = {
  id: string;
  title: string;
  desc?: string;
  /** أصناف العرض بأسمائها في المنيو — الأسعار بتتجاب من الداتابيز */
  items: { name: string; q: number }[];
  price: number;
  image?: string;
};

export const BUNDLES: Bundle[] = [
  {
    id: 'family',
    title: 'عرض العيلة',
    desc: '3 شيش + 2 كفتة',
    items: [
      { name: 'شيش', q: 3 },
      { name: 'كفتة', q: 2 },
    ],
    price: 290,
  },
  {
    id: 'grill',
    title: 'عرض الجريل',
    desc: 'وجبة مكس جريل + سلطة خضراء + طحينة',
    items: [
      { name: 'وجبة مكس جريل', q: 1 },
      { name: 'سلطة خضراء', q: 1 },
      { name: 'سلطة طحينة', q: 1 },
    ],
    price: 195,
  },
  {
    id: 'hawawshi',
    title: 'عرض الحواوشي',
    desc: 'حواوشي مكس جبن + حواوشي كلاسيك + كولا',
    items: [
      { name: 'حواوشي مكس جبن', q: 1 },
      { name: 'حواوشي كلاسيك', q: 1 },
      { name: 'في كولا', q: 1 },
    ],
    price: 199,
  },
  {
    id: 'shilla',
    title: 'عرض الشلة',
    desc: '2 وجبة كفتة + 2 وجبة شيش + سلطات',
    items: [
      { name: 'وجبة كفتة', q: 2 },
      { name: 'وجبة شيش', q: 2 },
      { name: 'سلطة خضراء', q: 1 },
      { name: 'سلطة طحينة', q: 1 },
    ],
    price: 520,
  },
];


export const HERO = { tag: 'من منيو بريسكي', title: 'الاختيار صعب؟ هتختار انهي؟', sub: 'وجبات الأرز مع الجريل', image: 'img/hero.jpg', to: '/c/meals' };

export const SLIDES: { id: string; tag: string; title: string; sub: string; image: string; to: string }[] = [
  { id: 'sl1', tag: 'من منيو بريسكي', title: 'الاختيار صعب؟ هتختار انهي؟', sub: 'وجبات الأرز مع الجريل', image: 'img/hero.jpg', to: '/c/meals' },
  { id: 'sl2', tag: 'واكلين الجو', title: 'ساندوتشات مشوية طازجة', sub: 'تبدأ من 60 ج', image: 'img/sand.jpg', to: '/c/sandwiches' },
  { id: 'sl3', tag: 'توصيل لكل تلا', title: 'طلبك يوصلك سخن', sub: 'رسوم التوصيل 20 ج بس', image: 'img/plate1.jpg', to: '/c/meals' },
];

export type Offer = {
  id: string;
  tag: string;
  title: string;
  contents?: string;
  image?: string;
  priceNote?: string;
  to?: string;
};
export const OFFERS: Offer[] = [
  {
    id: 'of1',
    tag: 'واكلين الجو',
    title: 'ساندوتشات مشوية طازجة',
    contents: 'كفتة، شيش، طرب، سجق، كبدة، جريلد تشيكن',
    image: 'img/sand.jpg',
    priceNote: 'تبدأ من 60 ج',
    to: '/c/sandwiches',
  },
  {
    id: 'of2',
    tag: 'وجبة كاملة',
    title: 'وجبة مكس جريل',
    contents: 'أرز + 3 شيش + جريلد تشيكن + كفتة، ومعاها 2 عيش وسلطة وطحينة',
    image: 'img/plate2.jpg',
  },
  {
    id: 'of3',
    tag: 'وجبة كاملة',
    title: 'وجبة كفتة',
    contents: 'أرز + 2 سيخ كفتة، ومعاها 2 عيش وسلطة وطحينة',
    image: 'img/plate1.jpg',
  },
];
