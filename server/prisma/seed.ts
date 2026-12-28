import 'dotenv/config';
import { PrismaClient, CurrencyType, DriverStatus, UserRole, SubmissionRequestType } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { normalizeYemenPhone } from '../src/utils/phone.js';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 بدء تعبئة البيانات الأولية لمنصة مسار اليمن...');

  // 1. Seed Users (Admin, Moderator, Customer)
  const usersToSeed = [
    {
      name: 'إدارة مسار اليمن',
      phone: '770000001',
      role: UserRole.admin,
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@Masar2026',
    },
    {
      name: 'مشرف المراجعة',
      phone: '770000002',
      role: UserRole.moderator,
      password: process.env.SEED_MOD_PASSWORD || 'Mod@Masar2026',
    },
    {
      name: 'مستخدم تجريبي',
      phone: '770000003',
      role: UserRole.customer,
      password: process.env.SEED_USER_PASSWORD || 'User@Masar2026',
    },
  ];

  for (const u of usersToSeed) {
    const normalized = normalizeYemenPhone(u.phone);
    if (!normalized.valid || !normalized.normalized) {
      throw new Error(`Invalid seed user phone: ${u.phone}`);
    }
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { phone: normalized.normalized },
      update: { name: u.name, role: u.role },
      create: {
        name: u.name,
        phone: normalized.normalized,
        role: u.role,
        passwordHash,
      },
    });
  }

  // 2. Seed 12 Realistic Drivers & Transport Offices
  const driversSeed = [
    {
      phone: '771234501',
      name: 'مكتب الأمل للنقل البري',
      vehicleType: 'مكتب / شركة نقل',
      vehicleModel: 'باصات مرسيدس وهايس حديثة',
      station: 'فرزة باب الكبير - تعز',
      status: DriverStatus.admin_verified,
      verifiedLevel: 3,
      addedByRole: UserRole.admin,
      notes: 'رحلات يومية صباحية ومسائية مع شحن أمانات وطرود موثقة.',
      ratingAvg: 4.9,
      ratingCount: 142,
      routes: [
        { fromGov: 'تعز', toGov: 'عدن' },
        { fromGov: 'عدن', toGov: 'تعز' },
        { fromGov: 'تعز', toGov: 'صنعاء' },
      ],
    },
    {
      phone: '731234502',
      name: 'أبو محمد التعزي',
      vehicleType: 'صالون لاندكروزر',
      vehicleModel: 'تويوتا لاندكروزر 2022',
      station: 'فرزة بير باشا - تعز',
      status: DriverStatus.admin_verified,
      verifiedLevel: 2,
      addedByRole: UserRole.admin,
      notes: 'خبرة 12 سنة في طريق هيجة العبد وخط تعز - عدن، متاح للمشاوير الخاصة.',
      ratingAvg: 4.8,
      ratingCount: 64,
      routes: [
        { fromGov: 'تعز', toGov: 'عدن' },
        { fromGov: 'عدن', toGov: 'تعز' },
      ],
    },
    {
      phone: '772345503',
      name: 'شركة الرويشان للسفريات',
      vehicleType: 'مكتب / شركة نقل',
      vehicleModel: 'باصات VIP مكيفة 2024',
      station: 'شارع الزبيري - صنعاء',
      status: DriverStatus.admin_verified,
      verifiedLevel: 3,
      addedByRole: UserRole.admin,
      notes: 'رحلات داخلية يومية بين صنعاء وعدن وحضرموت، ودولية إلى الرياض وجدة.',
      ratingAvg: 4.7,
      ratingCount: 215,
      routes: [
        { fromGov: 'صنعاء', toGov: 'عدن' },
        { fromGov: 'عدن', toGov: 'صنعاء' },
        { fromGov: 'صنعاء', toGov: 'الرياض' },
      ],
    },
    {
      phone: '713456504',
      name: 'خالد صالح الحميدي',
      vehicleType: 'سيارة فوكسي / إنوفا',
      vehicleModel: 'تويوتا إنوفا 2020',
      station: 'فرزة جولة كالتكس - عدن',
      status: DriverStatus.reviewed_verified,
      verifiedLevel: 2,
      addedByRole: UserRole.customer,
      notes: 'رحلات يومية مريحة إلى المكلا وشبوة، تكييف ممتاز والانطلاق فجراً.',
      ratingAvg: 4.6,
      ratingCount: 38,
      routes: [
        { fromGov: 'عدن', toGov: 'حضرموت - المكلا' },
        { fromGov: 'حضرموت - المكلا', toGov: 'عدن' },
        { fromGov: 'عدن', toGov: 'شبوة' },
      ],
    },
    {
      phone: '784567505',
      name: 'ماجد علي الوصابي',
      vehicleType: 'باص هايس',
      vehicleModel: 'تويوتا هايس 2021',
      station: 'فرزة الصباحة - صنعاء',
      status: DriverStatus.admin_verified,
      verifiedLevel: 2,
      addedByRole: UserRole.admin,
      notes: 'خط صنعاء - إب - تعز ذهاباً وإياباً يومياً، يستقبل حجز المقاعد الأمامية.',
      ratingAvg: 4.8,
      ratingCount: 51,
      routes: [
        { fromGov: 'صنعاء', toGov: 'إب' },
        { fromGov: 'صنعاء', toGov: 'تعز' },
        { fromGov: 'إب', toGov: 'تعز' },
      ],
    },
    {
      phone: '705678506',
      name: 'سالم عوض باوزير',
      vehicleType: 'صالون لاندكروزر',
      vehicleModel: 'لاندكروزر GX 2019',
      station: 'فرزة الديس - المكلا',
      status: DriverStatus.reviewed_verified,
      verifiedLevel: 1,
      addedByRole: UserRole.customer,
      notes: 'خط الساحل حضرموت - الغيضة - سيئون، متعاون في الأمتعة العائلية.',
      ratingAvg: 4.5,
      ratingCount: 19,
      routes: [
        { fromGov: 'حضرموت - المكلا', toGov: 'المهرة - الغيضة' },
        { fromGov: 'حضرموت - المكلا', toGov: 'حضرموت - سيئون' },
      ],
    },
    {
      phone: '776789507',
      name: 'ياسر عبدالله الحاج',
      vehicleType: 'سيارة صغيرة (خصوصي)',
      vehicleModel: 'هيونداي إلنترا 2019',
      station: 'فرزة باب الناقة - الحديدة',
      status: DriverStatus.admin_verified,
      verifiedLevel: 2,
      addedByRole: UserRole.admin,
      notes: 'توصيل خاص من الباب إلى الباب على خط الحديدة - صنعاء.',
      ratingAvg: 4.7,
      ratingCount: 43,
      routes: [
        { fromGov: 'صنعاء', toGov: 'الحديدة' },
        { fromGov: 'الحديدة', toGov: 'صنعاء' },
      ],
    },
    {
      phone: '737890508',
      name: 'مكتب النخبة للسفريات الدولية',
      vehicleType: 'مكتب / شركة نقل',
      vehicleModel: 'حافلات بولمان دولية',
      station: 'جولة القاهرة - عدن',
      status: DriverStatus.admin_verified,
      verifiedLevel: 3,
      addedByRole: UserRole.admin,
      notes: 'رحلات دولية عبر منفذ الوديعة إلى جدة والرياض مع خدمة التخليص والتنسيق.',
      ratingAvg: 4.8,
      ratingCount: 127,
      routes: [
        { fromGov: 'عدن', toGov: 'جدة' },
        { fromGov: 'عدن', toGov: 'الرياض' },
        { fromGov: 'عدن', toGov: 'حضرموت - سيئون' },
      ],
    },
    {
      phone: '718901509',
      name: 'صادق محمد المأربي',
      vehicleType: 'صالون لاندكروزر',
      vehicleModel: 'لاندكروزر 2023',
      station: 'مجمع المطار - مأرب',
      status: DriverStatus.admin_verified,
      verifiedLevel: 2,
      addedByRole: UserRole.admin,
      notes: 'رحلات سريعة وآمنة بين مأرب وصنعاء وسيئون، التزام تام بالمواعيد.',
      ratingAvg: 4.9,
      ratingCount: 77,
      routes: [
        { fromGov: 'صنعاء', toGov: 'مأرب' },
        { fromGov: 'مأرب', toGov: 'حضرموت - سيئون' },
      ],
    },
    {
      phone: '789012510',
      name: 'عبدالرحمن الذماري',
      vehicleType: 'باص هايس',
      vehicleModel: 'تويوتا هايس 2018',
      station: 'فرزة رداع - ذمار',
      status: DriverStatus.reviewed_verified,
      verifiedLevel: 1,
      addedByRole: UserRole.customer,
      notes: 'رحلات صباحية منتظمة من ذمار إلى صنعاء وإب والبيضاء.',
      ratingAvg: 4.4,
      ratingCount: 22,
      routes: [
        { fromGov: 'ذمار', toGov: 'صنعاء' },
        { fromGov: 'ذمار', toGov: 'إب' },
      ],
    },
    {
      phone: '779123511',
      name: 'فؤاد حسن اليافعي',
      vehicleType: 'سيارة فوكسي / إنوفا',
      vehicleModel: 'تويوتا فوكسي 2021',
      station: 'فرزة المنصورة - عدن',
      status: DriverStatus.reviewed_verified,
      verifiedLevel: 2,
      addedByRole: UserRole.customer,
      notes: 'تغطية يومية لخط عدن - الضالع - لحج ومشاوير المطار.',
      ratingAvg: 4.6,
      ratingCount: 31,
      routes: [
        { fromGov: 'عدن', toGov: 'الضالع' },
        { fromGov: 'عدن', toGov: 'لحج' },
        { fromGov: 'عدن', toGov: 'أبين' },
      ],
    },
    {
      phone: '739234512',
      name: 'مؤسسة البركة للنقل الجماعي',
      vehicleType: 'مكتب / شركة نقل',
      vehicleModel: 'باصات سياحية مكيفة',
      station: 'شارع الستين الجنوبي - صنعاء',
      status: DriverStatus.admin_verified,
      verifiedLevel: 3,
      addedByRole: UserRole.admin,
      notes: 'تسيير رحلات يومية إلى عمران وصعدة وحجة مع حجوزات جماعية وعائلية.',
      ratingAvg: 4.7,
      ratingCount: 95,
      routes: [
        { fromGov: 'صنعاء', toGov: 'عمران' },
        { fromGov: 'صنعاء', toGov: 'صعدة' },
        { fromGov: 'صنعاء', toGov: 'حجة' },
      ],
    },
  ];

  for (const d of driversSeed) {
    const norm = normalizeYemenPhone(d.phone);
    if (!norm.valid || !norm.normalized || !norm.carrier) {
      throw new Error(`Invalid seed driver phone: ${d.phone}`);
    }

    const driver = await prisma.driver.upsert({
      where: { normalizedPhone: norm.normalized },
      update: {
        name: d.name,
        carrier: norm.carrier,
        vehicleType: d.vehicleType,
        vehicleModel: d.vehicleModel,
        station: d.station,
        status: d.status,
        verifiedLevel: d.verifiedLevel,
        addedByRole: d.addedByRole,
        notes: d.notes,
        ratingAvg: d.ratingAvg,
        ratingCount: d.ratingCount,
        deletedAt: null,
      },
      create: {
        normalizedPhone: norm.normalized,
        carrier: norm.carrier,
        name: d.name,
        vehicleType: d.vehicleType,
        vehicleModel: d.vehicleModel,
        station: d.station,
        status: d.status,
        verifiedLevel: d.verifiedLevel,
        addedByRole: d.addedByRole,
        notes: d.notes,
        ratingAvg: d.ratingAvg,
        ratingCount: d.ratingCount,
      },
    });

    for (const r of d.routes) {
      await prisma.driverRoute.upsert({
        where: {
          driverId_fromGov_toGov: {
            driverId: driver.id,
            fromGov: r.fromGov,
            toGov: r.toGov,
          },
        },
        update: {},
        create: {
          driverId: driver.id,
          fromGov: r.fromGov,
          toGov: r.toGov,
        },
      });
    }
  }

  // 3. Seed 12 Initial Fares with mandatory currency distinction
  const faresSeed = [
    {
      fromGov: 'تعز',
      toGov: 'عدن',
      busPrice: 12000,
      carPrice: 20000,
      privatePrice: 110000,
      currencyType: CurrencyType.YER_ADEN,
      sourceNote: 'تسعيرة استرشادية من فرزة باب الكبير (طبعة عدن)',
      isInternational: false,
    },
    {
      fromGov: 'صنعاء',
      toGov: 'عدن',
      busPrice: 25000,
      carPrice: 40000,
      privatePrice: 240000,
      currencyType: CurrencyType.YER_ADEN,
      sourceNote: 'متوسط تسعيرة مكاتب السفريات (طبعة عدن)',
      isInternational: false,
    },
    {
      fromGov: 'عدن',
      toGov: 'حضرموت - المكلا',
      busPrice: 22000,
      carPrice: 35000,
      privatePrice: 210000,
      currencyType: CurrencyType.YER_ADEN,
      sourceNote: 'تسعيرة استرشادية فرزة كالتكس (طبعة عدن)',
      isInternational: false,
    },
    {
      fromGov: 'عدن',
      toGov: 'حضرموت - سيئون',
      busPrice: 26000,
      carPrice: 42000,
      privatePrice: 250000,
      currencyType: CurrencyType.YER_ADEN,
      sourceNote: 'تسعيرة مكاتب عدن - وادي حضرموت (طبعة عدن)',
      isInternational: false,
    },
    {
      fromGov: 'عدن',
      toGov: 'الضالع',
      busPrice: 6000,
      carPrice: 10000,
      privatePrice: 60000,
      currencyType: CurrencyType.YER_ADEN,
      sourceNote: 'تسعيرة فرزة المنصورة (طبعة عدن)',
      isInternational: false,
    },
    {
      fromGov: 'حضرموت - المكلا',
      toGov: 'المهرة - الغيضة',
      busPrice: 20000,
      carPrice: 32000,
      privatePrice: 190000,
      currencyType: CurrencyType.YER_ADEN,
      sourceNote: 'تسعيرة خط الساحل الشرقي (طبعة عدن)',
      isInternational: false,
    },
    {
      fromGov: 'صنعاء',
      toGov: 'تعز',
      busPrice: 4500,
      carPrice: 7000,
      privatePrice: 42000,
      currencyType: CurrencyType.YER_SANAA,
      sourceNote: 'تسعيرة استرشادية من فرزة الصباحة (طبعة صنعاء)',
      isInternational: false,
    },
    {
      fromGov: 'صنعاء',
      toGov: 'إب',
      busPrice: 3000,
      carPrice: 5000,
      privatePrice: 30000,
      currencyType: CurrencyType.YER_SANAA,
      sourceNote: 'تسعيرة الهيئة العامة للنقل (طبعة صنعاء)',
      isInternational: false,
    },
    {
      fromGov: 'صنعاء',
      toGov: 'الحديدة',
      busPrice: 4000,
      carPrice: 6500,
      privatePrice: 38000,
      currencyType: CurrencyType.YER_SANAA,
      sourceNote: 'تسعيرة فرزة عصر - باب الناقة (طبعة صنعاء)',
      isInternational: false,
    },
    {
      fromGov: 'ذمار',
      toGov: 'صنعاء',
      busPrice: 2000,
      carPrice: 3500,
      privatePrice: 20000,
      currencyType: CurrencyType.YER_SANAA,
      sourceNote: 'تسعيرة فرزة رداع (طبعة صنعاء)',
      isInternational: false,
    },
    {
      fromGov: 'صنعاء',
      toGov: 'الرياض',
      busPrice: 380,
      carPrice: 550,
      privatePrice: 2800,
      currencyType: CurrencyType.SAR,
      sourceNote: 'تسعيرة تقريبية عبر منفذ الوديعة (شامل رسوم النقل)',
      isInternational: true,
    },
    {
      fromGov: 'عدن',
      toGov: 'جدة',
      busPrice: 420,
      carPrice: 600,
      privatePrice: 3200,
      currencyType: CurrencyType.SAR,
      sourceNote: 'تسعيرة مكاتب السفريات الدولية (ريال سعودي)',
      isInternational: true,
    },
  ];

  for (const f of faresSeed) {
    await prisma.fare.upsert({
      where: {
        fromGov_toGov_currencyType: {
          fromGov: f.fromGov,
          toGov: f.toGov,
          currencyType: f.currencyType,
        },
      },
      update: {
        busPrice: f.busPrice,
        carPrice: f.carPrice,
        privatePrice: f.privatePrice,
        sourceNote: f.sourceNote,
        isInternational: f.isInternational,
        deletedAt: null,
      },
      create: f,
    });
  }

  // 4. Seed 2 sample pending submissions for the Admin Moderation Queue (idempotent)
  const pendingSamples = [
    {
      normalizedPhone: '774445566',
      requestType: SubmissionRequestType.customer_add,
      submitterName: 'عبدالله سعيد',
      submitterPhone: '734445511',
      guarantor: null,
      payloadJson: {
        name: 'أمين عبدالغني الشرعبي',
        carrier: 'يمن موبايل',
        vehicleType: 'سيارة فوكسي / إنوفا',
        vehicleModel: 'تويوتا فوكسي 2020',
        station: 'فرزة عصيفرة - تعز',
        notes: 'جربته الأسبوع الماضي في خط تعز - عدن وكان ملتزماً جداً بالموعد.',
        routes: [{ fromGov: 'تعز', toGov: 'عدن' }],
        requestedLevel: 1,
      },
    },
    {
      normalizedPhone: '735556677',
      requestType: SubmissionRequestType.driver_verify,
      submitterName: 'حسين سالم العولقي',
      submitterPhone: '735556677',
      guarantor: 'أبو ناصر العولقي - مسؤول فرزة عتق',
      payloadJson: {
        name: 'حسين سالم العولقي',
        carrier: 'YOU',
        vehicleType: 'صالون لاندكروزر',
        vehicleModel: 'تويوتا لاندكروزر 2021',
        plateNumber: 'شبوة 4/18923',
        station: 'فرزة عتق - شبوة',
        notes: 'أطلب التوثيق في المستوى الثاني على خط شبوة - عدن والمكلا.',
        routes: [
          { fromGov: 'شبوة', toGov: 'عدن' },
          { fromGov: 'شبوة', toGov: 'حضرموت - المكلا' },
        ],
        requestedLevel: 2,
        pledgeAccepted: true,
      },
    },
  ];

  for (const s of pendingSamples) {
    const existing = await prisma.pendingSubmission.findFirst({
      where: {
        normalizedPhone: s.normalizedPhone,
        status: 'pending',
      },
    });
    if (!existing) {
      await prisma.pendingSubmission.create({
        data: {
          normalizedPhone: s.normalizedPhone,
          requestType: s.requestType,
          submitterName: s.submitterName,
          submitterPhone: s.submitterPhone,
          guarantor: s.guarantor,
          payloadJson: s.payloadJson,
          status: 'pending',
        },
      });
    }
  }

  console.log('✅ اكتملت تعبئة البيانات بنجاح:');
  console.log('   - حساب الإدارة: 770000001 (كلمة المرور: Admin@Masar2026)');
  console.log('   - حساب المشرف: 770000002 (كلمة المرور: Mod@Masar2026)');
  console.log('   - حساب الزبون: 770000003 (كلمة المرور: User@Masar2026)');
  console.log('   - 12 سائقاً ومكتباً، 12 تسعيرة، وطلبان قيد المراجعة.');
}

main()
  .catch((err) => {
    console.error('❌ خطأ أثناء تعبئة البيانات:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
