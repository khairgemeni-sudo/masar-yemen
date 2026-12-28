export const YEMEN_GOVERNORATES = [
  'صنعاء',
  'عدن',
  'تعز',
  'إب',
  'الحديدة',
  'حضرموت - المكلا',
  'حضرموت - سيئون',
  'ذمار',
  'مأرب',
  'شبوة',
  'أبين',
  'لحج',
  'الضالع',
  'البيضاء',
  'عمران',
  'حجة',
  'صعدة',
  'المحويت',
  'ريمة',
  'المهرة - الغيضة',
  'سقطرى',
  'الجوف',
] as const;

export const INTERNATIONAL_DESTINATIONS = [
  'الرياض',
  'جدة',
  'مكة المكرمة',
  'المدينة المنورة',
  'الدمام',
  'أبها',
  'نجران',
  'مسقط',
  'صلالة',
] as const;

export const ALL_LOCATIONS = [...YEMEN_GOVERNORATES, ...INTERNATIONAL_DESTINATIONS] as const;

export const VEHICLE_TYPES = [
  'باص نقل جماعي',
  'باص هايس',
  'صالون لاندكروزر',
  'سيارة فوكسي / إنوفا',
  'سيارة صغيرة (خصوصي)',
  'مكتب / شركة نقل',
] as const;

export const CARRIERS = ['يمن موبايل', 'YOU', 'سبأفون', 'واي'] as const;

export const CURRENCY_META = {
  YER_ADEN: {
    label: 'ريال يمني (طبعة عدن)',
    short: 'طبعة عدن',
    unit: 'ر.ي (عدن)',
    badgeClass: 'bg-tealbrand-50 text-tealbrand-700 border-tealbrand-200',
  },
  YER_SANAA: {
    label: 'ريال يمني (طبعة صنعاء)',
    short: 'طبعة صنعاء',
    unit: 'ر.ي (صنعاء)',
    badgeClass: 'bg-ochre-50 text-ochre-700 border-ochre-200',
  },
  SAR: {
    label: 'ريال سعودي',
    short: 'ريال سعودي',
    unit: 'ر.س',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
} as const;

export type CurrencyType = keyof typeof CURRENCY_META;

export const VERIFICATION_LEVELS = [
  {
    level: 1,
    title: 'المستوى 1 — رقم موثق',
    short: 'مستوى 1',
    summary: 'التأكد من صحة الرقم، نشاطه، والشبكة اليمنية مع خط سير فعلي.',
    requirements: ['رقم يمني فعّال (9 أرقام)', 'اسم السائق أو اللقب والفرزة', 'خط سير واحد على الأقل'],
  },
  {
    level: 2,
    title: 'المستوى 2 — سائق موثق',
    short: 'مستوى 2',
    summary: 'تحقق الإدارة من هوية السائق ورخصة القيادة وبيانات المركبة والضمين.',
    requirements: ['صورة البطاقة الشخصية أو الجواز (تُحفظ مشفّرة)', 'نوع المركبة والموديل ورقم اللوحة', 'اسم ضمين أو فرزة معروفة'],
  },
  {
    level: 3,
    title: 'المستوى 3 — مكتب / شركة نقل معتمدة',
    short: 'مستوى 3',
    summary: 'للشركات والمكاتب الرسمية التي تدير أسطولاً وحجوزات يومية أو دولية.',
    requirements: ['بيانات المكتب وموقعه الدقيق', 'أرقام التواصل والموظفين المناوبين', 'تعهد الالتزام بالتسعيرة الرسمية والاسترشادية'],
  },
] as const;

export const REPORT_REASONS = [
  'رقم مغلق أو لا يرد',
  'مخالف للتسعيرة الاسترشادية',
  'بيانات خط السير أو المركبة غير صحيحة',
  'سلوك غير مهني أو عدم التزام بالموعد',
  'رقم مكرر أو غير خاص بسائق',
] as const;

export function carrierBadgeClass(carrier: string): string {
  switch (carrier) {
    case 'يمن موبايل':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'YOU':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'سبأفون':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'واي':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('en-US').format(amount);
}
