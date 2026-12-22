import type { Locale } from '../types/cloud';

export const LOCALE_OPTIONS: Array<{
  code: Locale;
  label: string;
  shortLabel: string;
  dir: 'rtl' | 'ltr';
}> = [
  { code: 'ar', label: 'العربية', shortLabel: 'AR', dir: 'rtl' },
  { code: 'ku', label: 'کوردی (سۆرانی)', shortLabel: 'KU', dir: 'rtl' },
  { code: 'en', label: 'English', shortLabel: 'EN', dir: 'ltr' },
  { code: 'tr', label: 'Türkçe', shortLabel: 'TR', dir: 'ltr' },
  { code: 'fr', label: 'Français', shortLabel: 'FR', dir: 'ltr' },
];

export function isRtlLocale(locale: Locale): boolean {
  return locale === 'ar' || locale === 'ku';
}

export function pickText(
  locale: Locale,
  map: { ar: string; en: string; ku?: string; tr?: string; fr?: string }
): string {
  return map[locale] || map.en || map.ar;
}

export const COPY: Record<
  Locale,
  {
    brand: string;
    nav: {
      home: string;
      host: string;
      freeHost: string;
      maker: string;
      tools: string;
      design: string;
      account: string;
      signIn: string;
    };
    hero: {
      kicker: string;
      title: string;
      subtitle: string;
      ctaPrimary: string;
      ctaSecondary: string;
      stats: { label: string; value: string }[];
    };
    ecosystem: {
      heading: string;
      subheading: string;
      items: {
        num: string;
        key: 'host' | 'free-host' | 'maker' | 'tools' | 'design';
        title: string;
        desc: string;
        cta: string;
      }[];
    };
    host: {
      heading: string;
      subheading: string;
      freeHeading: string;
      freeSubheading: string;
      all: string;
      vps: string;
      game: string;
      botHost: string;
      web: string;
      deployBtn: string;
      deployFreeBtn: string;
      perMonth: string;
      freeLabel: string;
      regionLabel: string;
      serverNamePlaceholder: string;
      confirmDeploy: string;
      cancel: string;
    };
    maker: {
      heading: string;
      subheading: string;
      all: string;
      discord: string;
      telegram: string;
      createBtn: string;
      botNameLabel: string;
      tokenLabel: string;
      prefixLabel: string;
      activityLabel: string;
      tokenPlaceholder: string;
      confirmCreate: string;
    };
    tools: {
      heading: string;
      subheading: string;
      tabs: {
        embed: string;
        network: string;
        formatter: string;
        cron: string;
      };
    };
    design: {
      heading: string;
      subheading: string;
      tabs: {
        createpack: string;
        packagetext: string;
        enhance: string;
        rembg: string;
        blur: string;
        resize: string;
      };
    };
    account: {
      loginTitle: string;
      loginSubtitle: string;
      registerTitle: string;
      registerSubtitle: string;
      discordBtn: string;
      orEmail: string;
      nameLabel: string;
      emailLabel: string;
      passwordLabel: string;
      signInBtn: string;
      createAccountBtn: string;
      switchToRegister: string;
      switchToLogin: string;
      sidebar: {
        overview: string;
        services: string;
        bots: string;
        billing: string;
        tickets: string;
        security: string;
        owner: string;
        logout: string;
      };
    };
    apps: {
      launcherTitle: string;
      database: string;
      store: string;
      design: string;
      x: string;
      cv: string;
    };
    footer: {
      tagline: string;
      rights: string;
      email: string;
    };
  }
> = {
  ar: {
    brand: 'ايجيس',
    nav: {
      home: 'الرئيسية',
      host: 'الاستضافة',
      freeHost: 'استضافة مجانية',
      maker: 'صانع البوتات',
      tools: 'الأدوات العامة',
      design: 'خدمات التصميم',
      account: 'حسابي',
      signIn: 'تسجيل الدخول',
    },
    hero: {
      kicker: 'منظومة سحابية متكاملة · نسخة الشتاء القرمزية · تشغيل 24/7 بدون توقف',
      title: 'حساب واحد لكل خدمات ايجيس.',
      subtitle:
        'استضافة سريعة، بوتات ديسكورد وتيليجرام مجانية وفائقة السرعة (سيستم، تذاكر، بنك، ستريك، أفتار تلقائي)، استوديو خدمات التصميم المتكامل، وضع نظارة ميتا VR، والأدوات العامة في منصة واحدة.',
      ctaPrimary: 'ابدأ الآن عبر AEGIS Account',
      ctaSecondary: 'استعرض باقات الاستضافة',
      stats: [
        { label: 'استمرارية التشغيل 24/7', value: '99.98%' },
        { label: 'سرعة استجابة البوتات', value: '< 12ms' },
        { label: 'حماية DDoS مدمجة', value: '1.2 Tbps' },
        { label: 'الرصيد الترحيبي للأعضاء', value: '150 AGC' },
      ],
    },
    ecosystem: {
      heading: 'خدمات منظومة AEGIS السحابية',
      subheading: 'كل أداة وخادم وبوت مرتبط ومُزامَن سحابياً مع حسابك في ايجيس على مدار الساعة.',
      items: [
        {
          num: '01.',
          key: 'host',
          title: 'AEGIS Host — استضافة الخوادم والألعاب',
          desc: 'سيرفرات VPS بمعالجات EPYC وRyzen 9، استضافة ماينكرافت وفايف إم، واستضافة بوتات 24/7 مع طرفية تحكم حية.',
          cta: 'تصفح الباقات',
        },
        {
          num: '02.',
          key: 'free-host',
          title: 'AEGIS Free Host — الاستضافة المجانية',
          desc: 'انشر خوادم وبوتات مجانية بدون تكلفة مع استمرارية عمل حقيقية ولوحة تحكم كاملة.',
          cta: 'تشغيل خادم مجاني',
        },
        {
          num: '03.',
          key: 'maker',
          title: 'AEGIS Maker — صانع البوتات 24/7',
          desc: 'بوتات بنك، ستريك، أفتار كل 5 دقائق، سيستم، تذاكر، متجر، ميوزك، وألعاب مجانية سريعة ومرتبة.',
          cta: 'إنشاء بوت جديد',
        },
        {
          num: '04.',
          key: 'design',
          title: 'خدمات التصميم — استوديو الصور والبكجات',
          desc: 'تصميم بكجات عام للجميع، توضيح الصور، إزالة الخلفية، البلور الاحترافي، وتغيير الحجم الفوري.',
          cta: 'فتح خدمات التصميم',
        },
        {
          num: '05.',
          key: 'tools',
          title: 'الأدوات العامة — خدمات دسكورد والمطورين',
          desc: 'وضع نظارة ميتا VR الحقيقي، حالة الحساب 24/7، الكويستات، تثبيت الفويس، تحميل الفيديو بدون علامة، وفحص الشبكة.',
          cta: 'فتح الأدوات العامة',
        },
      ],
    },
    host: {
      heading: 'AEGIS Host — باقات الاستضافة السحابية',
      subheading: 'موارد مخصصة، أقراص NVMe فائقة السرعة، وتفعيل تلقائي فوري.',
      freeHeading: 'AEGIS Free Host — الاستضافة المجانية الموسّعة',
      freeSubheading: 'ابدأ مشاريعك وبوتاتك مجاناً بدون قيود صارمة مع تشغيل مستمر.',
      all: 'الكل',
      vps: 'سيرفرات VPS',
      game: 'خوادم الألعاب',
      botHost: 'استضافة البوتات',
      web: 'المواقع والـ API',
      deployBtn: 'نشر الخادم الآن',
      deployFreeBtn: 'تشغيل مجاني الآن',
      perMonth: '/ شهرياً',
      freeLabel: 'مجاني',
      regionLabel: 'موقع الخادم (Region)',
      serverNamePlaceholder: 'مثال: AEGIS-Node-01',
      confirmDeploy: 'تأكيد النشر والخصم من المحفظة',
      cancel: 'إلغاء',
    },
    maker: {
      heading: 'AEGIS Bot Maker — صانع البوتات 24/7',
      subheading: 'أنظمة مرتبة ومثقفة وسريعة جداً: بنك، ستريك، أفتار تلقائي كل 5 دقائق، سيستم، تذاكر، ميوزك، وألعاب.',
      all: 'جميع المنصات',
      discord: 'Discord',
      telegram: 'Telegram',
      createBtn: 'تخصيص وتشغيل البوت',
      botNameLabel: 'اسم البوت',
      tokenLabel: 'توكن البوت (يُحفظ مشفراً)',
      prefixLabel: 'بادئة الأوامر (Prefix)',
      activityLabel: 'حالة البوت (Activity)',
      tokenPlaceholder: 'أدخل التوكن أو اتركه للتجربة الآمنة',
      confirmCreate: 'إنشاء وتشغيل البوت 24/7',
    },
    tools: {
      heading: 'الأدوات العامة — ايجيس',
      subheading: 'مركز أدوات متكامل لإدارة حسابات دسكورد، وضع نظارة ميتا VR، الكويستات، الصوت، والبرمجة.',
      tabs: {
        embed: 'منشئ Discord Embed & Webhook',
        network: 'فاحص DNS والمنافذ الحقيقي',
        formatter: 'منسق ومحقق JSON / ENV',
        cron: 'مولد Cron وأوامر التشغيل',
      },
    },
    design: {
      heading: 'خدمات التصميم — استوديو الصور والبكجات',
      subheading: 'كل أدوات التصميم في مكان واحد عام للجميع: تصميم البكجات، توضيح الصور، إزالة الخلفية، البلور، وتغيير الحجم بسرعة فائقة.',
      tabs: {
        createpack: 'إنشاء بكج',
        packagetext: 'تصميم البكجات والبنرات',
        enhance: 'توضيح وتحسين الصورة',
        rembg: 'إزالة الخلفية',
        blur: 'تأثير البلور',
        resize: 'تغيير حجم الصورة',
      },
    },
    account: {
      loginTitle: 'تسجيل الدخول إلى ايجيس Account',
      loginSubtitle: 'حساب واحد سحابي يحفظ كل بوتاتك وتوكناتك وتبقى خدماتك شغالة حتى بعد إغلاق الموقع.',
      registerTitle: 'إنشاء حساب AEGIS Account جديد',
      registerSubtitle: 'احصل على رصيد ترحيبي 150.00 AGC (AEGIS Credit) لتشغيل البوتات والخوادم مجاناً.',
      discordBtn: 'المتابعة عبر Discord (مُوصى به)',
      orEmail: 'أو المتابعة عبر البريد الإلكتروني',
      nameLabel: 'الاسم الكامل',
      emailLabel: 'البريد الإلكتروني',
      passwordLabel: 'كلمة المرور',
      signInBtn: 'تسجيل الدخول',
      createAccountBtn: 'إنشاء الحساب',
      switchToRegister: 'ليس لديك حساب؟ أنشئ حساباً جديداً',
      switchToLogin: 'لديك حساب بالفعل؟ سجّل الدخول',
      sidebar: {
        overview: 'نظرة عامة',
        services: 'خوادمي والكونسول',
        bots: 'بوتاتي (Maker)',
        billing: 'المحفظة والفواتير',
        tickets: 'تذاكر الدعم الفني',
        security: 'الحساب والأمان',
        owner: 'الإدارة العليا',
        logout: 'تسجيل الخروج',
      },
    },
    apps: {
      launcherTitle: 'خدمات ايجيس',
      database: 'قواعد البيانات',
      store: 'المتجر',
      design: 'خدمات التصميم',
      x: 'روابط X',
      cv: 'السيرة الذاتية',
    },
    footer: {
      tagline: 'منصة ايجيس السحابية للخوادم، التصميم، وصناعة البوتات باستمرارية 24/7.',
      rights: '© 2026 ايجيس. جميع الحقوق محفوظة.',
      email: 'support@aegis-cloud.io',
    },
  },
  ku: {
    brand: 'ايجيس',
    nav: {
      home: 'سەرەکی',
      host: 'هۆستینگ',
      freeHost: 'هۆستی خۆڕایی',
      maker: 'دروستکەری بۆت',
      tools: 'ئامرازە گشتییەکان',
      design: 'خزمەتگوزاری دیزاین',
      account: 'هەژمارەکەم',
      signIn: 'چوونەژوورەوە',
    },
    hero: {
      kicker: 'سیستەمی هەوری تەواو · وەشانی زستانەی سوور · کارکردنی ٢٤/٧',
      title: 'یەک هەژمار بۆ هەموو خزمەتگوزارییەکانی ايجيس.',
      subtitle:
        'هۆستینگی خێرا، بۆتی دیسکۆرد و تێلیگرامی خۆڕایی و زۆر خێرا (بانک، ستریک، ئەڤاتاری هەموو ٥ خولەک)، ستۆدیۆی دیزاین، دۆخی Meta VR، و ئامرازە گشتییەکان لە یەک شوێن.',
      ctaPrimary: 'ئێستا دەست پێبکە بە AEGIS Account',
      ctaSecondary: 'بینینی پلانەکانی هۆستینگ',
      stats: [
        { label: 'بەردەوامی کارکردن ٢٤/٧', value: '99.98%' },
        { label: 'خێرایی وەڵامدانەوەی بۆت', value: '< 12ms' },
        { label: 'پاراستنی DDoS', value: '1.2 Tbps' },
        { label: 'باڵانسی سەرەتایی', value: '150 AGC' },
      ],
    },
    ecosystem: {
      heading: 'خزمەتگوزارییەکانی ايجيس',
      subheading: 'هەموو ئامراز و سێرڤەر و بۆتێک بە شێوەی ئۆتۆماتیکی لەگەڵ هەژمارەکەت هاودەم دەبێت.',
      items: [
        {
          num: '01.',
          key: 'host',
          title: 'AEGIS Host — هۆستینگی سێرڤەر و یاری',
          desc: 'سێرڤەری VPS و یاری بە هێزی NVMe و کۆنسۆڵی ڕاستەوخۆ.',
          cta: 'بینینی پلانەکان',
        },
        {
          num: '02.',
          key: 'free-host',
          title: 'AEGIS Free Host — هۆستینگی خۆڕایی',
          desc: 'دروستکردنی سێرڤەر و بۆت بە خۆڕایی و بەردەوامی ٢٤/٧.',
          cta: 'دەستپێکردنی خۆڕایی',
        },
        {
          num: '03.',
          key: 'maker',
          title: 'AEGIS Maker — دروستکەری بۆت ٢٤/٧',
          desc: 'بۆتی بانک، ستریک، ئەڤاتار (هەموو ٥ خولەک)، سیستەم، تیکێت، مۆسیقا و یاری بە خۆڕایی.',
          cta: 'دروستکردنی بۆت',
        },
        {
          num: '04.',
          key: 'design',
          title: 'خزمەتگوزاری دیزاین — وێنە و پاکێج',
          desc: 'دیزاینی پاکێج بۆ هەمووان، ڕوونکردنەوەی وێنە، لابردنی پاشبنەما، بلۆر، و گۆڕینی قەبارە.',
          cta: 'کردنەوەی دیزاین',
        },
        {
          num: '05.',
          key: 'tools',
          title: 'ئامرازە گشتییەکان — دیسکۆرد و پەرەپێدەر',
          desc: 'دۆخی Meta VR، کوێست، جێگیرکردنی دەنگ، داگرتنی ڤیدیۆ بێ لۆگۆ، و پشکنینی تۆڕ.',
          cta: 'کردنەوەی ئامرازەکان',
        },
      ],
    },
    host: {
      heading: 'AEGIS Host — پلانەکانی هۆستینگ',
      subheading: 'سەرچاوەی تایبەت و NVMeی زۆر خێرا و کاراکردنی دەستبەجێ.',
      freeHeading: 'AEGIS Free Host — هۆستی خۆڕایی',
      freeSubheading: 'پڕۆژە و بۆتەکانت بە خۆڕایی دەست پێبکە.',
      all: 'هەموو',
      vps: 'VPS',
      game: 'یارییەکان',
      botHost: 'هۆستی بۆت',
      web: 'وێب و API',
      deployBtn: 'دروستکردنی سێرڤەر',
      deployFreeBtn: 'دەستپێکردنی خۆڕایی',
      perMonth: '/ مانگانە',
      freeLabel: 'خۆڕایی',
      regionLabel: 'شوێنی سێرڤەر',
      serverNamePlaceholder: 'نموونە: AEGIS-Node-01',
      confirmDeploy: 'دڵنیاکردنەوە و دروستکردن',
      cancel: 'پاشگەزبوونەوە',
    },
    maker: {
      heading: 'AEGIS Bot Maker — دروستکەری بۆت ٢٤/٧',
      subheading: 'سیستەمی ڕێک و زۆر خێرا: بانک، ستریک، ئەڤاتاری ئۆتۆماتیکی هەموو ٥ خولەک، سیستەم و مۆسیقا.',
      all: 'هەموو پلاتفۆرمەکان',
      discord: 'Discord',
      telegram: 'Telegram',
      createBtn: 'ڕێکخستن و کارپێکردن',
      botNameLabel: 'ناوی بۆت',
      tokenLabel: 'تۆکنی بۆت (بە پارێزراوی هەڵدەگیرێت)',
      prefixLabel: 'پێشگر (Prefix)',
      activityLabel: 'دۆخی بۆت (Activity)',
      tokenPlaceholder: 'تۆکن دابنێ یان بە بەتاڵی بیهێڵەرەوە بۆ تاقیکردنەوە',
      confirmCreate: 'دروستکردن و کارپێکردن ٢٤/٧',
    },
    tools: {
      heading: 'ئامرازە گشتییەکان — ايجيس',
      subheading: 'ئامرازەکانی دیسکۆرد، Meta VR، کوێست، دەنگ، و پەرەپێدان.',
      tabs: {
        embed: 'دروستکەری Embed & Webhook',
        network: 'پشکنەری DNS و پۆرت',
        formatter: 'ڕێکخەری JSON / ENV',
        cron: 'دروستکەری Cron',
      },
    },
    design: {
      heading: 'خزمەتگوزاری دیزاین — ستۆدیۆی وێنە و پاکێج',
      subheading: 'هەموو ئامرازەکانی دیزاین لە یەک شوێن بۆ هەمووان: پاکێج، ڕوونکردنەوەی وێنە، لابردنی پاشبنەما، بلۆر، و گۆڕینی قەبارە.',
      tabs: {
        createpack: 'دروستکردنی پاکێج',
        packagetext: 'دیزاینی پاکێج و بانەر',
        enhance: 'ڕوونکردنەوەی وێنە',
        rembg: 'لابردنی پاشبنەما',
        blur: 'کاریگەری بلۆر',
        resize: 'گۆڕینی قەبارەی وێنە',
      },
    },
    account: {
      loginTitle: 'چوونەژوورەوە بۆ ايجيس Account',
      loginSubtitle: 'یەک هەژمار هەموو بۆت و تۆکنەکانت بە شێوەی ٢٤/٧ دەپارێزێت.',
      registerTitle: 'دروستکردنی هەژماری AEGIS نوێ',
      registerSubtitle: 'باڵانسی سەرەتایی 150.00 AGC وەردەگریت.',
      discordBtn: 'بەردەوامبە لەگەڵ Discord',
      orEmail: 'یان بە ئیمەیڵ',
      nameLabel: 'ناوی تەواو',
      emailLabel: 'ئیمەیڵ',
      passwordLabel: 'وشەی نهێنی',
      signInBtn: 'چوونەژوورەوە',
      createAccountBtn: 'دروستکردنی هەژمار',
      switchToRegister: 'هەژمارت نییە؟ هەژمارێک دروست بکە',
      switchToLogin: 'هەژمارت هەیە؟ بچۆ ژوورەوە',
      sidebar: {
        overview: 'پوختە',
        services: 'سێرڤەرەکانم',
        bots: 'بۆتەکانم (Maker)',
        billing: 'جزدان و پسوولەکان',
        tickets: 'تیکێتی پاڵپشتی',
        security: 'هەژمار و ئاسایش',
        owner: 'بەڕێوەبەرایەتی باڵا',
        logout: 'چوونەدەرەوە',
      },
    },
    apps: {
      launcherTitle: 'خزمەتگوزارییەکانی ايجيس',
      database: 'بنکەی زانیاری',
      store: 'فرۆشگا',
      design: 'دیزاین',
      x: 'لینکەکانی X',
      cv: 'سیڤی',
    },
    footer: {
      tagline: 'پلاتفۆرمی ايجيس بۆ هۆستینگ، دیزاین، و بۆتەکانی ٢٤/٧.',
      rights: '© 2026 ايجيس. هەموو مافێک پارێزراوە.',
      email: 'support@aegis-cloud.io',
    },
  },
  en: {
    brand: 'AEGIS',
    nav: {
      home: 'Home',
      host: 'Host',
      freeHost: 'Free Host',
      maker: 'Bot Maker',
      tools: 'General Tools',
      design: 'Design Studio',
      account: 'Account',
      signIn: 'Sign In',
    },
    hero: {
      kicker: 'Unified Cloud Infrastructure · Winter Crimson Edition · 24/7 Persistent',
      title: 'One account for every ايجيس service.',
      subtitle:
        'High-speed hosting, free 24/7 Discord & Telegram bots (Bank, Streak, Auto-Avatar every 5 min, System, Tickets, Music), dedicated Design Studio, real Meta Quest VR presence, and General Tools.',
      ctaPrimary: 'Open AEGIS Account',
      ctaSecondary: 'Explore Hosting Plans',
      stats: [
        { label: 'Persistent 24/7 Uptime', value: '99.98%' },
        { label: 'Bot Response Speed', value: '< 12ms' },
        { label: 'Anycast DDoS Shield', value: '1.2 Tbps' },
        { label: 'Starter Member Credit', value: '150 AGC' },
      ],
    },
    ecosystem: {
      heading: 'ايجيس Ecosystem',
      subheading: 'Every server, bot instance, token, and VR presence syncs automatically to your ايجيس account.',
      items: [
        {
          num: '01.',
          key: 'host',
          title: 'AEGIS Host — VPS & Game Servers',
          desc: 'Dedicated Ryzen 9 and EPYC compute nodes for Minecraft, FiveM, Rust, Discord bots, and full-root Linux VPS.',
          cta: 'Browse Plans',
        },
        {
          num: '02.',
          key: 'free-host',
          title: 'AEGIS Free Host — Zero-Cost Tier',
          desc: 'Launch starter web and game nodes at zero cost with instant deployment and continuous uptime.',
          cta: 'Launch Free Node',
        },
        {
          num: '03.',
          key: 'maker',
          title: 'AEGIS Maker — 24/7 Ultra-Fast Bots',
          desc: 'Free Bank, Streak, Auto-Avatar (5 min), System, Tickets, Music, Storefront, and Games bots online nonstop.',
          cta: 'Create a Bot',
        },
        {
          num: '04.',
          key: 'design',
          title: 'Design Studio — Images & Packages',
          desc: 'Public package & banner designer, image enhance/clarity, background removal, blur, and smart resize.',
          cta: 'Open Design Studio',
        },
        {
          num: '05.',
          key: 'tools',
          title: 'General Tools — Discord & Dev Utilities',
          desc: 'Real Meta Quest VR status, 24/7 Presence, Quests, Voice Pin, watermark-free video downloads, and DNS tools.',
          cta: 'Open General Tools',
        },
      ],
    },
    host: {
      heading: 'AEGIS Host — Cloud & Game Infrastructure',
      subheading: 'Dedicated resources, Gen4 NVMe storage, and instant automated deployment.',
      freeHeading: 'AEGIS Free Host — Starter Compute Tier',
      freeSubheading: 'Deploy your bots and test nodes for free with generous allowances.',
      all: 'All',
      vps: 'Cloud VPS',
      game: 'Game Servers',
      botHost: 'Bot Hosting',
      web: 'Web & API',
      deployBtn: 'Deploy Server',
      deployFreeBtn: 'Launch Free Instance',
      perMonth: '/ month',
      freeLabel: 'Free',
      regionLabel: 'Deployment Region',
      serverNamePlaceholder: 'e.g. AEGIS-Node-01',
      confirmDeploy: 'Confirm & Provision',
      cancel: 'Cancel',
    },
    maker: {
      heading: 'AEGIS Bot Maker — 24/7 Always-On Bots',
      subheading: 'Clean, structured, ultra-fast bots: Bank, Streak, Auto-Avatar every 5 min, System, Tickets, Music, and Games.',
      all: 'All Platforms',
      discord: 'Discord',
      telegram: 'Telegram',
      createBtn: 'Configure & Deploy Bot',
      botNameLabel: 'Bot Display Name',
      tokenLabel: 'Bot Token (stored encrypted)',
      prefixLabel: 'Command Prefix',
      activityLabel: 'Status Activity',
      tokenPlaceholder: 'Paste token or leave blank for sandbox mode',
      confirmCreate: 'Deploy Bot 24/7',
    },
    tools: {
      heading: 'General Tools — ايجيس',
      subheading: 'All-in-one Discord & cloud tools for VR mode, 24/7 presence, quests, voice pin, and automation.',
      tabs: {
        embed: 'Discord Embed & Webhook',
        network: 'Live DNS & Port Checker',
        formatter: 'JSON / ENV Validator',
        cron: 'Cron & Startup Builder',
      },
    },
    design: {
      heading: 'Design Studio — Images & Packages',
      subheading: 'All design tools in one public workspace: package & banner designer, image enhance, background removal, blur, and resize.',
      tabs: {
        createpack: 'Create Package',
        packagetext: 'Package & Banner Designer',
        enhance: 'Image Enhance / Clarity',
        rembg: 'Remove Background',
        blur: 'Blur Effect',
        resize: 'Resize Image',
      },
    },
    account: {
      loginTitle: 'Sign in to ايجيس Account',
      loginSubtitle: 'One cloud account that preserves your bots, tokens, and 24/7 services.',
      registerTitle: 'Create your AEGIS Account',
      registerSubtitle: 'Includes 150.00 AGC (AEGIS Credit) starter credit.',
      discordBtn: 'Continue with Discord',
      orEmail: 'or continue with email',
      nameLabel: 'Full Name',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      signInBtn: 'Sign In',
      createAccountBtn: 'Create Account',
      switchToRegister: "Don't have an account? Create one",
      switchToLogin: 'Already have an account? Sign in',
      sidebar: {
        overview: 'Overview',
        services: 'My Servers & Console',
        bots: 'My Bots (Maker)',
        billing: 'Wallet & Invoices',
        tickets: 'Support Tickets',
        security: 'Profile & Security',
        owner: 'Admin Console',
        logout: 'Sign Out',
      },
    },
    apps: {
      launcherTitle: 'ايجيس Apps',
      database: 'Database',
      store: 'Store',
      design: 'Design Studio',
      x: 'AEGIS X',
      cv: 'CV',
    },
    footer: {
      tagline: 'Unified ايجيس platform for 24/7 hosting, design tools, and automated Discord bots.',
      rights: '© 2026 ايجيس. All rights reserved.',
      email: 'support@aegis-cloud.io',
    },
  },
  tr: {
    brand: 'AEGIS',
    nav: {
      home: 'Ana Sayfa',
      host: 'Hosting',
      freeHost: 'Ücretsiz Host',
      maker: 'Bot Yapıcı',
      tools: 'Genel Araçlar',
      design: 'Tasarım Stüdyosu',
      account: 'Hesabım',
      signIn: 'Giriş Yap',
    },
    hero: {
      kicker: 'Birleşik Bulut Altyapısı · Kış Kızılı Sürümü · 7/24 Kesintisiz',
      title: 'Tüm ايجيس hizmetleri için tek hesap.',
      subtitle:
        'Hızlı hosting, ücretsiz ve ultra hızlı 7/24 Discord & Telegram botları (Banka, Streak, 5 dk Oto-Avatar), Tasarım Stüdyosu, gerçek Meta Quest VR durumu ve Genel Araçlar.',
      ctaPrimary: 'AEGIS Account Oluştur',
      ctaSecondary: 'Hosting Planları',
      stats: [
        { label: '7/24 Kesintisiz Çalışma', value: '99.98%' },
        { label: 'Bot Yanıt Hızı', value: '< 12ms' },
        { label: 'Anycast DDoS Koruması', value: '1.2 Tbps' },
        { label: 'Başlangıç Kredisi', value: '150 AGC' },
      ],
    },
    ecosystem: {
      heading: 'ايجيس Ekosistemi',
      subheading: 'Her sunucu, bot ve ayar hesabınızla otomatik senkronize olur.',
      items: [
        {
          num: '01.',
          key: 'host',
          title: 'AEGIS Host — VPS ve Oyun Sunucuları',
          desc: 'Minecraft, FiveM, botlar ve Linux VPS için yüksek hızlı NVMe düğümleri.',
          cta: 'Planları İncele',
        },
        {
          num: '02.',
          key: 'free-host',
          title: 'AEGIS Free Host — Ücretsiz Katman',
          desc: 'Ücretsiz web ve oyun düğümlerini 7/24 çalışır şekilde başlatın.',
          cta: 'Ücretsiz Başlat',
        },
        {
          num: '03.',
          key: 'maker',
          title: 'AEGIS Maker — 7/24 Hızlı Botlar',
          desc: 'Banka, Streak, 5 dk Oto-Avatar, Sistem, Destek, Müzik ve Oyun botları ücretsiz.',
          cta: 'Bot Oluştur',
        },
        {
          num: '04.',
          key: 'design',
          title: 'Tasarım Stüdyosu — Görsel & Paket',
          desc: 'Herkese açık paket tasarımcısı, netleştirme, arka plan kaldırma, bulanıklaştırma ve yeniden boyutlandırma.',
          cta: 'Tasarımı Aç',
        },
        {
          num: '05.',
          key: 'tools',
          title: 'Genel Araçlar — Discord & Geliştirici',
          desc: 'Gerçek Meta VR durumu, 7/24 Presence, Görevler, Ses Sabitleme ve filigransız video indirme.',
          cta: 'Araçları Aç',
        },
      ],
    },
    host: {
      heading: 'AEGIS Host — Bulut ve Oyun Altyapısı',
      subheading: 'Özel kaynaklar, Gen4 NVMe ve anında kurulum.',
      freeHeading: 'AEGIS Free Host — Ücretsiz Başlangıç',
      freeSubheading: 'Projelerinizi ve botlarınızı ücretsiz başlatın.',
      all: 'Tümü',
      vps: 'VPS',
      game: 'Oyun Sunucuları',
      botHost: 'Bot Hosting',
      web: 'Web & API',
      deployBtn: 'Sunucuyu Kur',
      deployFreeBtn: 'Ücretsiz Başlat',
      perMonth: '/ ay',
      freeLabel: 'Ücretsiz',
      regionLabel: 'Bölge',
      serverNamePlaceholder: 'Örn: AEGIS-Node-01',
      confirmDeploy: 'Onayla ve Başlat',
      cancel: 'İptal',
    },
    maker: {
      heading: 'AEGIS Bot Maker — 7/24 Botlar',
      subheading: 'Düzenli ve ultra hızlı sistemler: Banka, Streak, 5 dk Oto-Avatar, Sistem ve Müzik.',
      all: 'Tüm Platformlar',
      discord: 'Discord',
      telegram: 'Telegram',
      createBtn: 'Botu Başlat',
      botNameLabel: 'Bot Adı',
      tokenLabel: 'Bot Token (şifreli saklanır)',
      prefixLabel: 'Ön Ek (Prefix)',
      activityLabel: 'Bot Durumu',
      tokenPlaceholder: 'Token yapıştırın veya test için boş bırakın',
      confirmCreate: '7/24 Oluştur ve Başlat',
    },
    tools: {
      heading: 'Genel Araçlar — ايجيس',
      subheading: 'Discord VR, Presence, Görevler ve geliştirici araçları.',
      tabs: {
        embed: 'Discord Embed & Webhook',
        network: 'DNS ve Port Kontrolü',
        formatter: 'JSON / ENV Doğrulayıcı',
        cron: 'Cron Oluşturucu',
      },
    },
    design: {
      heading: 'Tasarım Stüdyosu — Görsel & Paketler',
      subheading: 'Tüm tasarım araçları tek yerde: Paket tasarımcısı, netleştirme, arka plan silme, bulanıklık ve boyutlandırma.',
      tabs: {
        createpack: 'Paket Oluştur',
        packagetext: 'Paket & Banner Tasarımı',
        enhance: 'Görsel Netleştirme',
        rembg: 'Arka Plan Kaldır',
        blur: 'Bulanıklık (Blur)',
        resize: 'Boyut Değiştir',
      },
    },
    account: {
      loginTitle: 'ايجيس Hesabına Giriş',
      loginSubtitle: 'Botlarınız ve tokenleriniz 7/24 güvenle senkronize edilir.',
      registerTitle: 'Yeni AEGIS Hesabı Oluştur',
      registerSubtitle: '150.00 AGC başlangıç kredisi dahildir.',
      discordBtn: 'Discord ile Devam Et',
      orEmail: 'veya e-posta ile devam et',
      nameLabel: 'Ad Soyad',
      emailLabel: 'E-posta Adresi',
      passwordLabel: 'Şifre',
      signInBtn: 'Giriş Yap',
      createAccountBtn: 'Hesap Oluştur',
      switchToRegister: 'Hesabınız yok mu? Kayıt olun',
      switchToLogin: 'Zaten hesabınız var mı? Giriş yapın',
      sidebar: {
        overview: 'Genel Bakış',
        services: 'Sunucularım',
        bots: 'Botlarım (Maker)',
        billing: 'Cüzdan ve Faturalar',
        tickets: 'Destek Talepleri',
        security: 'Profil ve Güvenlik',
        owner: 'Yönetim',
        logout: 'Çıkış Yap',
      },
    },
    apps: {
      launcherTitle: 'ايجيس Uygulamaları',
      database: 'Veritabanı',
      store: 'Mağaza',
      design: 'Tasarım',
      x: 'AEGIS X',
      cv: 'CV',
    },
    footer: {
      tagline: '7/24 hosting, tasarım ve otomatik Discord botları için ايجيس.',
      rights: '© 2026 ايجيس. Tüm hakları saklıdır.',
      email: 'support@aegis-cloud.io',
    },
  },
  fr: {
    brand: 'AEGIS',
    nav: {
      home: 'Accueil',
      host: 'Hébergement',
      freeHost: 'Gratuit',
      maker: 'Bot Maker',
      tools: 'Outils Généraux',
      design: 'Studio Design',
      account: 'Compte',
      signIn: 'Connexion',
    },
    hero: {
      kicker: 'Infrastructure Cloud Unifiée · Édition Hiver Pourpre · 24/7',
      title: 'Un seul compte pour tous les services ايجيس.',
      subtitle:
        'Hébergement haute vitesse, bots Discord & Telegram gratuits 24/7 (Banque, Streak, Auto-Avatar 5 min), Studio Design complet, statut Meta Quest VR réel et Outils Généraux.',
      ctaPrimary: 'Ouvrir un compte AEGIS',
      ctaSecondary: 'Voir les offres',
      stats: [
        { label: 'Disponibilité 24/7', value: '99.98%' },
        { label: 'Vitesse des Bots', value: '< 12ms' },
        { label: 'Protection DDoS', value: '1.2 Tbps' },
        { label: 'Crédit de départ', value: '150 AGC' },
      ],
    },
    ecosystem: {
      heading: 'Écosystème ايجيس',
      subheading: 'Chaque serveur, bot et configuration est synchronisé automatiquement avec votre compte.',
      items: [
        {
          num: '01.',
          key: 'host',
          title: 'AEGIS Host — Serveurs VPS & Jeux',
          desc: 'Nœuds NVMe haute performance pour Minecraft, FiveM, bots et VPS Linux.',
          cta: 'Voir les plans',
        },
        {
          num: '02.',
          key: 'free-host',
          title: 'AEGIS Free Host — Offre Gratuite',
          desc: 'Déployez vos projets et bots gratuitement en continu 24/7.',
          cta: 'Lancer gratuitement',
        },
        {
          num: '03.',
          key: 'maker',
          title: 'AEGIS Maker — Bots Ultra-Rapides',
          desc: 'Bots Banque, Streak, Auto-Avatar (5 min), Système, Tickets, Musique et Jeux gratuits.',
          cta: 'Créer un bot',
        },
        {
          num: '04.',
          key: 'design',
          title: 'Studio Design — Images & Packs',
          desc: 'Designer de packs public, amélioration d’image, suppression d’arrière-plan, flou et redimensionnement.',
          cta: 'Ouvrir le studio',
        },
        {
          num: '05.',
          key: 'tools',
          title: 'Outils Généraux — Discord & Dev',
          desc: 'Statut Meta VR réel, présence 24/7, Quêtes, Voice Pin et téléchargement vidéo sans filigrane.',
          cta: 'Ouvrir les outils',
        },
      ],
    },
    host: {
      heading: 'AEGIS Host — Infrastructure Cloud & Jeux',
      subheading: 'Ressources dédiées, NVMe Gen4 et déploiement instantané.',
      freeHeading: 'AEGIS Free Host — Offre Starter',
      freeSubheading: 'Lancez vos bots et serveurs de test gratuitement.',
      all: 'Tout',
      vps: 'VPS',
      game: 'Jeux',
      botHost: 'Bots',
      web: 'Web & API',
      deployBtn: 'Déployer',
      deployFreeBtn: 'Lancer gratuitement',
      perMonth: '/ mois',
      freeLabel: 'Gratuit',
      regionLabel: 'Région',
      serverNamePlaceholder: 'ex: AEGIS-Node-01',
      confirmDeploy: 'Confirmer et déployer',
      cancel: 'Annuler',
    },
    maker: {
      heading: 'AEGIS Bot Maker — Bots 24/7',
      subheading: 'Systèmes propres et ultra-rapides : Banque, Streak, Auto-Avatar 5 min, Système et Musique.',
      all: 'Toutes plateformes',
      discord: 'Discord',
      telegram: 'Telegram',
      createBtn: 'Configurer et déployer',
      botNameLabel: 'Nom du bot',
      tokenLabel: 'Token du bot (chiffré)',
      prefixLabel: 'Préfixe',
      activityLabel: 'Activité',
      tokenPlaceholder: 'Collez le token ou laissez vide pour le mode test',
      confirmCreate: 'Déployer 24/7',
    },
    tools: {
      heading: 'Outils Généraux — ايجيس',
      subheading: 'Suite complète d’outils Discord et cloud.',
      tabs: {
        embed: 'Discord Embed & Webhook',
        network: 'Vérificateur DNS & Ports',
        formatter: 'Validateur JSON / ENV',
        cron: 'Générateur Cron',
      },
    },
    design: {
      heading: 'Studio Design — Images & Packs',
      subheading: 'Tous les outils de design en accès public : designer de packs, netteté, suppression de fond, flou et redimensionnement.',
      tabs: {
        createpack: 'Créer un Pack',
        packagetext: 'Designer de Packs & Bannières',
        enhance: 'Améliorer / Netteté',
        rembg: 'Supprimer le fond',
        blur: 'Effet de flou',
        resize: 'Redimensionner',
      },
    },
    account: {
      loginTitle: 'Connexion à ايجيس Account',
      loginSubtitle: 'Vos bots et tokens restent actifs 24/7 même après la fermeture du site.',
      registerTitle: 'Créer un compte AEGIS',
      registerSubtitle: 'Inclut 150.00 AGC de crédit de départ.',
      discordBtn: 'Continuer avec Discord',
      orEmail: 'ou continuer par e-mail',
      nameLabel: 'Nom complet',
      emailLabel: 'Adresse e-mail',
      passwordLabel: 'Mot de passe',
      signInBtn: 'Se connecter',
      createAccountBtn: 'Créer le compte',
      switchToRegister: 'Pas encore de compte ? S’inscrire',
      switchToLogin: 'Déjà un compte ? Se connecter',
      sidebar: {
        overview: 'Aperçu',
        services: 'Mes Serveurs',
        bots: 'Mes Bots (Maker)',
        billing: 'Portefeuille & Factures',
        tickets: 'Tickets Support',
        security: 'Profil & Sécurité',
        owner: 'Console Admin',
        logout: 'Déconnexion',
      },
    },
    apps: {
      launcherTitle: 'Apps ايجيس',
      database: 'Base de données',
      store: 'Boutique',
      design: 'Design',
      x: 'AEGIS X',
      cv: 'CV',
    },
    footer: {
      tagline: 'Plateforme ايجيس pour l’hébergement, le design et les bots Discord 24/7.',
      rights: '© 2026 ايجيس. Tous droits réservés.',
      email: 'support@aegis-cloud.io',
    },
  },
};
