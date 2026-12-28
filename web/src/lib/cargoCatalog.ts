export type CargoTier = 'light' | 'medium' | 'heavy';

export interface CargoService {
  id: string;
  governorate: string;
  tier: CargoTier;
  title: string;
  providerName: string;
  phone: string;
  carrier: 'يمن موبايل' | 'YOU' | 'سبأفون' | 'واي';
  vehicleType: string;
  maxCapacity: string;
  coverage: string;
  estimatedFare: string;
  currencyShort: string;
  workersAvailable: boolean;
  notes: string;
}

export const CARGO_TIERS: Record<
  CargoTier,
  { label: string; subtitle: string; badgeClass: string }
> = {
  light: {
    label: 'حمولات خفيفة وطلبات',
    subtitle: 'طرود، طلبات تجارية، أغراض منزلية خفيفة (دباب / بيك أب صغير)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  medium: {
    label: 'حمولات متوسطة',
    subtitle: 'نقل أثاث شقق، بضائع محلات، مواد بناء متوسطة (دينا / شاص / هيلوكس)',
    badgeClass: 'bg-tealbrand-50 text-tealbrand-700 border-tealbrand-200',
  },
  heavy: {
    label: 'حمولات ثقيلة',
    subtitle: 'شاحنات، قلابات، تريلات نقل ثقيل بين المحافظات والموانئ',
    badgeClass: 'bg-ochre-50 text-ochre-700 border-ochre-200',
  },
};

export const CARGO_CATALOG: CargoService[] = [
  {
    id: 'cargo-light-sanaa-1',
    governorate: 'صنعاء',
    tier: 'light',
    title: 'توصيل طلبات وحمولات خفيفة داخل صنعاء',
    providerName: 'سريع للنقل الخفيف (أبو عمار)',
    phone: '771800101',
    carrier: 'يمن موبايل',
    vehicleType: 'دباب نقل / سوزوكي مغلق',
    maxCapacity: 'حتى 600 كجم',
    coverage: 'جميع أحياء وشوارع أمانة العاصمة',
    estimatedFare: '2,000 - 5,000',
    currencyShort: 'ر.ي (صنعاء)',
    workersAvailable: true,
    notes: 'توصيل سريع للطلبات التجارية، الكراتين، والأجهزة المنزلية الخفيفة.',
  },
  {
    id: 'cargo-med-sanaa-1',
    governorate: 'صنعاء',
    tier: 'medium',
    title: 'نقل عفش وبضائع متوسطة — دينا مغلقة',
    providerName: 'مؤسسة الأمانة لنقل الأثاث',
    phone: '734800102',
    carrier: 'YOU',
    vehicleType: 'دينا إيسوزو 4 طن',
    maxCapacity: 'حتى 4 طن',
    coverage: 'صنعاء والمحافظات المجاورة',
    estimatedFare: '15,000 - 35,000',
    currencyShort: 'ر.ي (صنعاء)',
    workersAvailable: true,
    notes: 'يتوفر عمال تحميل وتفريغ وتغليف للأثاث المنزلي والمكتبي.',
  },
  {
    id: 'cargo-heavy-aden-1',
    governorate: 'عدن',
    tier: 'heavy',
    title: 'نقل ثقيل وحاويات من ميناء عدن للمحافظات',
    providerName: 'مكتب الخليج للنقل الثقيل',
    phone: '772800201',
    carrier: 'يمن موبايل',
    vehicleType: 'تريلة مرسيدس / شاحنة نقل ثقيل',
    maxCapacity: '20 - 40 طن',
    coverage: 'عدن ← تعز ← صنعاء ← حضرموت ← مأرب',
    estimatedFare: 'حسب الحمولة والخط',
    currencyShort: 'ر.ي (عدن)',
    workersAvailable: false,
    notes: 'نقل حاويات وبضائع الجملة والمعدات الثقيلة بسندات رسمية.',
  },
  {
    id: 'cargo-light-aden-1',
    governorate: 'عدن',
    tier: 'light',
    title: 'توصيل طلبات وأمانات خفيفة داخل عدن',
    providerName: 'مندوب عدن السريع (فيصل)',
    phone: '715800202',
    carrier: 'سبأفون',
    vehicleType: 'سيارة توصيل / دباب مكيف',
    maxCapacity: 'حتى 400 كجم',
    coverage: 'المنصورة، الشيخ عثمان، خور مكسر، كريتر، المعلا',
    estimatedFare: '4,000 - 8,000',
    currencyShort: 'ر.ي (عدن)',
    workersAvailable: true,
    notes: 'استلام وتسليم من الباب للباب خلال نفس الساعة.',
  },
  {
    id: 'cargo-med-taiz-1',
    governorate: 'تعز',
    tier: 'medium',
    title: 'نقل حمولات متوسطة وعفش داخل تعز والحوبان',
    providerName: 'أبو هاشم للنقل المتوسط',
    phone: '776800301',
    carrier: 'يمن موبايل',
    vehicleType: 'دينا / هيلوكس شاص',
    maxCapacity: '1.5 - 3.5 طن',
    coverage: 'المدينة، بير باشا، عصيفرة، الحوبان',
    estimatedFare: '25,000 - 60,000',
    currencyShort: 'ر.ي (عدن)',
    workersAvailable: true,
    notes: 'خبرة في شوارع تعز والمرتفعات مع توفر عمال تحميل عند الطلب.',
  },
  {
    id: 'cargo-heavy-mukalla-1',
    governorate: 'حضرموت - المكلا',
    tier: 'heavy',
    title: 'شاحنات وقلابات نقل ثقيل — المكلا وسيئون',
    providerName: 'شركة حضرموت للشحن الثقيل',
    phone: '788800401',
    carrier: 'يمن موبايل',
    vehicleType: 'شاحنة 6 ويل / قلاب / تريلة',
    maxCapacity: '15 - 35 طن',
    coverage: 'المكلا، فوة، سيئون، شبوة، المهرة',
    estimatedFare: 'حسب الحمولة والمسافة',
    currencyShort: 'ر.ي (عدن)',
    workersAvailable: false,
    notes: 'نقل مواد بناء، مولدات، وشحنات تجارية بين الساحل والوادي.',
  },
];
