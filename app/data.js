// Qasr Al Halaweyat — prototype data. Menu & photos from the live QR menu (sebahi.services), prices in USD.
window.QASR = (function () {
  const branches = [
    { id: 'malla', name: { en: 'Malla · Beirut', ar: 'الملا · بيروت' }, area: { en: 'Algeria St, Sanayeh / Aisha Bakkar', ar: 'شارع الجزائر، الصنائع / عائشة بكار' },
      phone: '01 745 752', wa: '9613215616', hours: { en: 'Daily 6 AM – 10 PM', ar: 'يومياً ٦ ص – ١٠ م' },
      open: true, paused: false, deliveryFee: 1.66, minOrder: 5, eta: '25–35 min', lat: 33.8906, lng: 35.4893, main: true,
      feeTiers: [{ upTo: 2, fee: 1.66 }, { upTo: 5, fee: 2.77 }, { upTo: 8, fee: 3.5 }], radiusKm: 8,
      zones: ['Hamra', 'Sanayeh', 'Verdun', 'Ras Beirut', 'Ain El Mreisseh', 'Mazraa', 'Tallet El Khayat', 'Koraytem', 'Manara'] },
    { id: 'kaskas', name: { en: 'Kaskas · Beirut', ar: 'قصقص · بيروت' }, area: { en: 'Kaskas, Beirut', ar: 'قصقص، بيروت' },
      phone: '01 745 752', wa: '9613215616', hours: { en: 'Coming soon', ar: 'قريباً' },
      open: false, paused: false, deliveryFee: 2.0, minOrder: 5, eta: '30–40 min', lat: 33.8745, lng: 35.5035, note: { en: 'Coming soon — order from Malla', ar: 'قريباً — اطلب من فرع الملا' },
      zones: ['Kaskas', 'Mazraa', 'Barbir', 'Tarik El Jdideh', 'Sabra', 'Mar Elias', 'Bachoura', 'Chiyah'] },
    { id: 'aramoun', name: { en: 'Aramoun · Choueifat', ar: 'عرمون · الشويفات' }, area: { en: 'Aramoun main road, Choueifat', ar: 'طريق عرمون العام، الشويفات' },
      phone: '05 810 404', wa: '9613215616', hours: { en: 'Daily 7 AM – 10 PM', ar: 'يومياً ٧ ص – ١٠ م' },
      open: true, paused: false, deliveryFee: 1.66, minOrder: 8, eta: '35–45 min', lat: 33.7885, lng: 35.4826,
      // same distance prices as Malla until Aramoun's own prices are set (panel → Branches). Pin: set exact spot in panel → Set on map.
      feeTiers: [{ upTo: 2, fee: 1.66 }, { upTo: 5, fee: 2.77 }, { upTo: 8, fee: 3.5 }], radiusKm: 8,
      zones: ['Aramoun', 'Choueifat', 'Bchamoun', 'Khalde', 'Dawhet Aramoun', 'Doha', 'Naameh'] },
  ];

  // International: dry sweets only (maamoul, baklawa, boxes). DHL express, priced per kg band.
  const intl = {
    carrier: 'DHL Express', minOrderUsd: 40, freeOver: 250, packagingNote: { en: 'Vacuum-sealed tins, handed to DHL within 24 hours', ar: 'علب محكمة الإغلاق، تُسلَّم لـ DHL خلال ٢٤ ساعة' },
    countries: [
      { code: 'AE', name: { en: 'United Arab Emirates', ar: 'الإمارات' }, flag: '🇦🇪', days: '2–3', enabled: true },
      { code: 'SA', name: { en: 'Saudi Arabia', ar: 'السعودية' }, flag: '🇸🇦', days: '3–4', enabled: true },
      { code: 'KW', name: { en: 'Kuwait', ar: 'الكويت' }, flag: '🇰🇼', days: '3–4', enabled: true },
      { code: 'QA', name: { en: 'Qatar', ar: 'قطر' }, flag: '🇶🇦', days: '3–4', enabled: true },
      { code: 'FR', name: { en: 'France', ar: 'فرنسا' }, flag: '🇫🇷', days: '3–5', enabled: true },
      { code: 'DE', name: { en: 'Germany', ar: 'ألمانيا' }, flag: '🇩🇪', days: '3–5', enabled: true },
      { code: 'GB', name: { en: 'United Kingdom', ar: 'بريطانيا' }, flag: '🇬🇧', days: '3–5', enabled: true },
      { code: 'SE', name: { en: 'Sweden', ar: 'السويد' }, flag: '🇸🇪', days: '4–6', enabled: true },
      { code: 'US', name: { en: 'United States', ar: 'الولايات المتحدة' }, flag: '🇺🇸', days: '4–6', enabled: true },
      { code: 'CA', name: { en: 'Canada', ar: 'كندا' }, flag: '🇨🇦', days: '4–6', enabled: true },
      { code: 'AU', name: { en: 'Australia', ar: 'أستراليا' }, flag: '🇦🇺', days: '5–7', enabled: true },
      { code: 'BR', name: { en: 'Brazil', ar: 'البرازيل' }, flag: '🇧🇷', days: '6–9', enabled: false },
    ],
  };
  // Every other country DHL Express serves from Lebanon. Like the 12 above, they are charged DHL's live price + the owner's markup
  // (+ optional extra per country), and show only while live DHL prices are on (Settings) or in the owner's test mode.
  // Left out on purpose: Lebanon itself, Israel (Lebanese law), and countries DHL Express does not serve or that are sanctioned.
  const ALL_DHL = 'AD AF AG AI AL AM AO AR AT AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BS BT BW BZ CD CF CG CH CI CK CL CM CN CO CR CV CY CZ DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO GA GD GE GF GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IN IQ IS IT JM JO JP KE KG KH KM KN KR KY KZ LA LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MQ MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PT PW PY RE RO RS RW SB SC SD SG SI SK SL SM SN SO SR SS ST SV SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG UY UZ VC VE VG VI VN VU WS YE ZA ZM ZW'.split(' ');
  const regionName = (code, lang) => { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(code) || code; } catch (e) { return code; } };
  const flagOf = code => String.fromCodePoint(...[...code].map(ch => 0x1F1E6 + ch.charCodeAt(0) - 65));
  ALL_DHL.filter(code => !intl.countries.some(c => c.code === code))
    .map(code => ({ code, name: { en: regionName(code, 'en'), ar: regionName(code, 'ar') }, flag: flagOf(code), days: '', enabled: true, liveOnly: true }))
    .sort((x, y) => x.name.en.localeCompare(y.name.en)).forEach(c => intl.countries.push(c));


  const categories = [
    { id: 'knefeh', name: { en: 'Qasr Knefeh Specials', ar: 'كنافة القصر' }, intl: false, emoji: '🧀' },
    { id: 'platters', name: { en: 'Platters', ar: 'صحون' }, intl: false, emoji: '🍽️' },
    { id: 'piece', name: { en: 'Trabulsiyeh by Piece', ar: 'حلويات طرابلسية بالقطعة' }, intl: false, emoji: '🍥' },
    { id: 'kilo', name: { en: 'Trabulsiyeh by Kilo', ar: 'حلويات طرابلسية بالكيلو' }, intl: false, emoji: '⚖️' },
    { id: 'maamoul', name: { en: 'Maamoul & Mad', ar: 'معمول ومد' }, intl: true, emoji: '🌙' },
    { id: 'baklawa', name: { en: 'Baklawa', ar: 'بقلاوة' }, intl: true, emoji: '💛' },
    { id: 'boxes', name: { en: 'Boxes & Nuts', ar: 'علب ومكسرات' }, intl: true, emoji: '🎁' },
  ];

  const sandwichOrPlate = [
    { id: 'serve', name: { en: 'Serving', ar: 'التقديم' }, min: 1, max: 1, choices: [
      { id: 'sandwich', name: { en: 'Sandwich (kaake)', ar: 'سندويش (كعكة)' }, price: 0 },
      { id: 'plate', name: { en: 'Plate', ar: 'صحن' }, price: 1.6 } ] },
    { id: 'extras', name: { en: 'Extras', ar: 'إضافات' }, min: 0, max: 2, choices: [
      { id: 'pist', name: { en: 'Pistachio', ar: 'فستق' }, price: 1.1 },
      { id: 'diet', name: { en: 'Diet (sugar-free syrup)', ar: 'دايت (قطر بدون سكر)' }, price: 0 } ] },
  ];
  const kiloSize = [
    { id: 'size', name: { en: 'Size', ar: 'الحجم' }, min: 1, max: 1, choices: [
      { id: 'half', name: { en: '½ kg', ar: 'نصف كيلو' }, price: 0 },
      { id: 'kg', name: { en: '1 kg', ar: 'كيلو' }, mult: 2 } ] },
  ];
  const tinBox = [
    { id: 'pack', name: { en: 'Packaging', ar: 'التغليف' }, min: 1, max: 1, choices: [
      { id: 'std', name: { en: 'Standard box', ar: 'علبة عادية' }, price: 0 },
      { id: 'gift', name: { en: 'Gift tin + ribbon', ar: 'علبة هدية معدنية + شريطة' }, price: 3 } ] },
  ];

  const I = (id, cat, en, ar, price, img, opt = {}) => ({ id, cat, name: { en, ar }, price, img: img ? `img/item_${id}.webp` : null, available: true, popular: false, desc: { en: '', ar: '' }, weightKg: 0.5, ...opt });

  const items = [
    // Knefeh specials
    I(1327, 'knefeh', 'Kaake Cheese', 'كعكة جبنة', 3.33, true, { popular: true, addons: sandwichOrPlate, desc: { en: 'Knefeh bil jibn in a sesame kaake, syrup on the side', ar: 'كنافة بجبنة بالكعكة مع القطر' } }),
    I(1328, 'knefeh', 'Kaake Ashta', 'كعكة قشطة', 3.33, false, { addons: sandwichOrPlate }),
    I(1329, 'knefeh', 'Kaake Cocktail', 'كعكة كوكتيل', 3.33, false, { addons: sandwichOrPlate, desc: { en: 'Half cheese, half ashta', ar: 'نص جبنة نص قشطة' } }),
    I(1330, 'knefeh', 'Lahmeh B Aajin', 'لحمة بعجين', 2.22, true, { popular: true, desc: { en: 'With mint and pomegranate molasses', ar: 'مع نعنع ودبس الرمان' } }),
    I(1332, 'knefeh', 'Knefeh Cheese Tray 2 kg', 'صينية كنافة جبنة ٢ كلغ', 40, true, { desc: { en: 'With syrup and 12 kaake', ar: 'مع قطر و١٢ كعكة' }, weightKg: 2.5 }),
    I(1403, 'knefeh', 'Knefeh ½ kg', 'كنافة نص كيلو', 10, false, { desc: { en: 'Cheese', ar: 'جبنة' } }),
    I(1334, 'knefeh', 'Combo Ashta Kilo', 'كومبو قشطة كيلو', 20, true, { popular: true, desc: { en: 'Mafroukeh samra & khadra, othmaliyeh, halawet el jibn', ar: 'تشكيلة من المفروكة السمرا والخضرا، عثملية، حلاوة' }, weightKg: 1 }),
    // Platters
    I(1336, 'platters', 'Halawet El Rez', 'حلاوة الرز', 4.44, true),
    I(1337, 'platters', 'Halawet El Jibn Rolls', 'حلاوة الجبن لفايف', 5.5, true, { popular: true }),
    I(1338, 'platters', 'Halawet El Jibn Slices', 'حلاوة الجبن شرحات', 5.5, false),
    I(1339, 'platters', 'Mad Ashta', 'مد قشطة', 4.44, true),
    I(1340, 'platters', 'Mad Mix', 'مد مشكل', 4.4, false),
    I(1341, 'platters', 'Mafroukeh Samra', 'مفروكة سمرا', 4.44, true),
    I(1342, 'platters', 'Mafroukeh Khadra', 'مفروكة خضرا', 5.56, true, { popular: true }),
    I(1343, 'platters', 'Othmaliyeh', 'عثملية', 4.44, true),
    I(1344, 'platters', 'Karabij with Natef', 'كرابيج مع ناطف', 5.56, true),
    I(1345, 'platters', 'Baklawa Plate', 'صحن بقلاوة', 5.56, true),
    I(1346, 'platters', 'Moufataka', 'مفتقة', 2.7, true),
    I(2798, 'platters', 'Hadaf Ramadan', 'هدف رمضان', 5.5, false),
    // By piece
    I(1351, 'piece', 'Shoabeyat Ashta', 'شعيبيات قشطة', 1.5, true, { desc: { en: 'Filled with fresh ashta', ar: 'محشوة بالقشطة الطازجة' } }),
    I(1352, 'piece', 'Shoabeyat bil Halib', 'شعيبيات بالحليب', 0.85, true, { desc: { en: 'Filled with cooked milk', ar: 'محشوة بالحليب المطبوخ' } }),
    I(1353, 'piece', 'Katayef Asafiri 12 pcs', 'قطايف عصافيري ١٢ حبة', 8.3, true, { popular: true }),
    I(1354, 'piece', 'Pistachio Cup', 'كاسة فستق', 2.78, true),
    I(2799, 'piece', 'Halawet El Jibn Roll', 'لفة حلاوة جبن', 1.39, false),
    // By kilo (price shown is ½ kg)
    I(1355, 'kilo', 'Karbouj Pistachio', 'كربوج فستق', 11.11, false, { addons: kiloSize }),
    I(1356, 'kilo', 'Karbouj Walnuts', 'كربوج جوز', 9.15, false, { addons: kiloSize }),
    I(1357, 'kilo', 'Karabij with Natef', 'كرابيج مع ناطف', 11.11, true, { addons: kiloSize }),
    I(1358, 'kilo', 'Mafroukeh Samra', 'مفروكة سمرا', 8.89, true, { addons: kiloSize }),
    I(1359, 'kilo', 'Mafroukeh Khadra', 'مفروكة خضرا', 11.11, true, { addons: kiloSize, popular: true }),
    I(1360, 'kilo', 'Halawet El Jibn Slices', 'حلاوة الجبن شرحات', 8.89, false, { addons: kiloSize }),
    I(1361, 'kilo', 'Othmaliyeh', 'عثملية', 8.89, true, { addons: kiloSize }),
    I(1362, 'kilo', 'Maakaroun', 'معكرون', 5.5, true, { addons: kiloSize }),
    I(1363, 'kilo', 'Halawet El Rez', 'حلاوة الرز', 7.78, true, { addons: kiloSize }),
    I(1364, 'kilo', 'Ashta Trabulsiyeh', 'قشطة طرابلسية', 7.78, false, { addons: kiloSize }),
    I(1365, 'kilo', 'Moufataka', 'مفتقة', 5.55, true, { addons: kiloSize }),
    // Maamoul & Mad (per kg unless noted)
    I(1373, 'maamoul', 'Sfouf', 'صفوف', 11.11, true, { weightKg: 1, addons: tinBox }),
    I(1374, 'maamoul', 'Namoura', 'نمورة', 11.11, true, { weightKg: 1, addons: tinBox }),
    I(1375, 'maamoul', 'Mad Ashta', 'مد قشطة', 15.56, true, { weightKg: 1, addons: tinBox, noIntl: true }),   // ashta: not shipped abroad
    I(1376, 'maamoul', 'Mad Dates', 'مد تمر', 11.11, true, { weightKg: 1, addons: tinBox }),
    I(1377, 'maamoul', 'Mad Walnuts', 'مد جوز', 17.8, true, { weightKg: 1, addons: tinBox }),
    I(1378, 'maamoul', 'Mad Pistachio', 'مد فستق', 20, true, { weightKg: 1, addons: tinBox, popular: true }),
    I(1379, 'maamoul', 'Mad Mix', 'مد مشكل', 14.44, true, { weightKg: 1, addons: tinBox, noIntl: true,   /* contains ashta: not shipped abroad */ desc: { en: 'Ashta, walnut, dates, pistachio, namoura, sfouf', ar: 'مكون من مد: قشطة / جوز / تمر / فستق / نمورة / صفوف' } }),
    I(1404, 'maamoul', 'Maamoul Soirée Dates', 'معمول سواريه تمر', 15.56, true, { weightKg: 1, addons: tinBox, desc: { en: '28 pieces per kg', ar: 'الكيلو ٢٨ حبة' } }),
    I(1405, 'maamoul', 'Maamoul Soirée Walnuts', 'معمول سواريه جوز', 20, true, { weightKg: 1, addons: tinBox, desc: { en: '28 pieces per kg', ar: 'الكيلو ٢٨ حبة' } }),
    I(1406, 'maamoul', 'Maamoul Soirée Pistachio', 'معمول سواريه فستق', 22.22, true, { weightKg: 1, addons: tinBox, popular: true, desc: { en: '28 pieces per kg', ar: 'الكيلو ٢٨ حبة' } }),
    I(1407, 'maamoul', 'Maamoul Soirée Mix', 'معمول سواريه مشكل', 20, true, { weightKg: 1, addons: tinBox, popular: true, desc: { en: '28 pieces per kg', ar: 'الكيلو ٢٨ حبة' } }),
    I(2790, 'maamoul', 'Maamoul Mix 6 pcs', 'معمول مشكل ٦ حبات', 7.5, false, { weightKg: 0.3, desc: { en: '2 dates, 2 walnut, 2 pistachio', ar: 'حبتين تمر، حبتين جوز، حبتين فستق' } }),
    // Baklawa (500 g)
    I(1380, 'baklawa', 'Baklawa Mix', 'بقلاوة مشكل', 11.11, true, { addons: [...kiloSize, ...tinBox], popular: true }),
    I(1381, 'baklawa', 'Hadaf Ramadan', 'هدف رمضان', 11.11, true, { addons: [...kiloSize, ...tinBox] }),
    I(1382, 'baklawa', 'Fingers Cashew', 'أصابع كاجو', 11.11, true, { addons: [...kiloSize, ...tinBox] }),
    I(1383, 'baklawa', 'Borma Pistachio', 'برما فستق', 20, true, { addons: [...kiloSize, ...tinBox], popular: true }),
    I(1384, 'baklawa', 'Kol W Shkor Cashew', 'كل واشكر كاجو', 11.11, true, { addons: [...kiloSize, ...tinBox] }),
    I(1385, 'baklawa', 'Nabulsiyeh Cashew', 'نابلسية كاجو', 11.11, true, { addons: [...kiloSize, ...tinBox] }),
    I(1386, 'baklawa', 'Basma', 'بسمة', 8.89, false, { addons: [...kiloSize, ...tinBox] }),
    // Boxes & nuts
    I(1387, 'boxes', 'Mixed Nuts Small', 'مكسرات مشكلة صغير', 5, false, { weightKg: 0.3 }),
    I(1388, 'boxes', 'Mixed Nuts Medium', 'مكسرات مشكلة وسط', 10, false, { weightKg: 0.6 }),
    I(1389, 'boxes', 'Mixed Nuts Large', 'مكسرات مشكلة كبير', 16.67, false, { weightKg: 1 }),
    I(1390, 'boxes', 'Mixed Nuts Diet', 'مكسرات دايت', 12, false, { weightKg: 0.6 }),
    I(1391, 'boxes', 'Mixed Nuts Krokan', 'مكسرات كروكان', 10, false, { weightKg: 0.6 }),
    I(1392, 'boxes', 'Sesame Slices', 'سمسمية', 2.5, false, { weightKg: 0.2 }),
    I(1393, 'boxes', 'Sesame & Pistachio Slices', 'سمسمية بالفستق', 3, false, { weightKg: 0.2 }),
    I(1398, 'boxes', 'Belgian Chocolate Box', 'علبة شوكولا بلجيكي', 40, false, { weightKg: 1, popular: true }),
    I(1399, 'boxes', 'Lozania', 'لوزينة', 5.56, false, { weightKg: 0.3 }),
    I(1400, 'boxes', 'Maamoul with Chocolate', 'معمول مغطس بالشوكولا', 16.67, false, { weightKg: 0.8 }),
    I(1401, 'boxes', 'Medjool Dates ½ kg', 'تمر مجدول نص كيلو', 8.33, false, { desc: { en: 'Jordanian Medjool', ar: 'تمر مجدول أردني' } }),
    I(1402, 'boxes', 'Barazek & Ghraybeh', 'برازق وغريبة', 8.33, false),
    I(2795, 'boxes', 'Petit Four', 'بيتي فور', 16, false, { weightKg: 0.8 }),
    I(1394, 'boxes', 'Cotton Candy Cup', 'غزل بنات كاسة', 1.11, false, { intlOnly: false, noIntl: true, weightKg: 0.1 }),
  ];

  // ---- Units & sizes, checked item by item against the shop's QR menu (sebahi.services/qrmenu, 6 Dec 2026) ----
  // unit = what the shown price buys: kg · half (½ kg) · plate · piece · tray · box · cup · pcs12 · pcs6 · (null = sold as named)
  const HALF = { id: 'half', name: { en: '½ kg', ar: 'نص كيلو' }, price: 0 };
  const KG_X2 = { id: 'kg', name: { en: '1 kg', ar: 'كيلو' }, mult: 2 };
  const KG_X3 = { id: 'kg15', name: { en: '1.5 kg', ar: 'كيلو ونص' }, mult: 3 };
  const KG1 = { id: 'kg1', name: { en: '1 kg', ar: 'كيلو' }, price: 0 };
  const halfOf = m => ({ id: 'half', name: { en: '½ kg', ar: 'نص كيلو' }, mult: m });
  const size = (...c) => ({ id: 'size', name: { en: 'Size', ar: 'الحجم' }, min: 1, max: 1, choices: c });
  const extraKaake = { id: 'kaake', name: { en: 'Extra kaake (empty)', ar: 'كعكة فاضية زيادة' }, price: 0.22 };
  const FIX = {
    1327: { unit: 'piece' }, 1328: { unit: 'piece' }, 1329: { unit: 'piece' },
    1330: { unit: 'piece', addons: [{ id: 'drink', name: { en: 'Add a drink', ar: 'أضف مشروب' }, min: 0, max: 2, choices: [
      { id: 'ayran', name: { en: 'Laban ayran', ar: 'لبن عيران' }, price: 1.11 }, { id: 'pepsi', name: { en: 'Pepsi', ar: 'بيبسي' }, price: 1.11 } ] }] },
    1332: { unit: 'tray', name: { en: 'Knefeh Cheese Tray', ar: 'صينية كنافة جبنة' }, addons: [
      size({ id: 'tray2', name: { en: '2 kg tray · 12 kaake', ar: 'صينية ٢ كيلو · ١٢ كعكة' }, price: 0 }, { id: 'tray3', name: { en: '3 kg tray', ar: 'صينية ٣ كيلو' }, price: 18.89 }),
      { id: 'extra', name: { en: 'Extras', ar: 'إضافات' }, min: 0, max: 1, choices: [extraKaake] } ] },
    1403: { unit: 'half', name: { en: 'Knefeh', ar: 'كنافة' }, weightKg: 0.5, addons: [ size(HALF, KG_X2),
      { id: 'extra', name: { en: 'Extras', ar: 'إضافات' }, min: 0, max: 2, choices: [ { id: 'diet', name: { en: 'Diet syrup', ar: 'قطر دايت' }, price: 3.33 }, extraKaake ] } ] },
    1334: { unit: 'kg', name: { en: 'Combo Ashta', ar: 'كومبو قشطة' }, addons: [size(KG1, halfOf(0.5))] },
    1353: { unit: 'pcs12', name: { en: 'Katayef Asafiri', ar: 'قطايف عصافيري' }, weightKg: 0.6, addons: [size(
      { id: 'p12', name: { en: '12 pieces', ar: '١٢ حبة' }, price: 0 }, { id: 'p6', name: { en: '6 pieces', ar: '٦ حبات' }, mult: 0.50241 })] },
    2790: { unit: 'pcs6', name: { en: 'Maamoul Mix', ar: 'معمول مشكل' }, addons: [size(
      { id: 'p6', name: { en: '6 pieces', ar: '٦ حبات' }, price: 0 }, { id: 'p12', name: { en: '12 pieces (dozen)', ar: '١٢ حبة (دزينة)' }, mult: 2 })] },
    1401: { unit: 'half', price: 10, name: { en: 'Medjool Dates', ar: 'تمر مجدول' } },
    1387: { unit: 'box' }, 1388: { unit: 'box' }, 1389: { unit: 'box' }, 1390: { unit: 'box' }, 1391: { unit: 'box' },
    1394: { unit: 'cup' },
    // the rest of the QR menu's "Boxes" section is sold by the box
    1392: { unit: 'box' }, 1393: { unit: 'box' }, 1398: { unit: 'box' }, 1399: { unit: 'box' }, 1400: { unit: 'box' }, 1402: { unit: 'box' }, 2795: { unit: 'box' }, 1395: { unit: 'box' }, 1396: { unit: 'box' }, 1397: { unit: 'box' },
  };
  // maamoul & mad: price per kg, ½ kg option (shop's own ½ kg prices)
  const MAAMOUL_HALF = { 1373: 0.5, 1374: 0.5, 1375: 0.5, 1376: 0.5, 1377: 0.5, 1378: 0.5, 1379: 0.5, 1404: 0.49807, 1405: 0.5, 1406: 0.5, 1407: 0.5 };
  // new items from the QR menu
  items.push(
    I(2787, 'maamoul', 'Maamoul Dates (1 piece)', 'معمول تمر (حبة)', 0.94, false, { weightKg: 0.05, unit: 'piece' }),
    I(2788, 'maamoul', 'Maamoul Walnuts (1 piece)', 'معمول جوز (حبة)', 1.33, false, { weightKg: 0.05, unit: 'piece' }),
    I(2789, 'maamoul', 'Maamoul Pistachio (1 piece)', 'معمول فستق (حبة)', 1.5, false, { weightKg: 0.05, unit: 'piece' }),
    I(1395, 'boxes', 'Cotton Candy Small', 'غزل بنات صغير', 2.22, false, { noIntl: true, weightKg: 0.1 }),
    I(1396, 'boxes', 'Cotton Candy Medium', 'غزل بنات وسط', 3.9, false, { noIntl: true, weightKg: 0.15 }),
    I(1397, 'boxes', 'Cotton Candy Large', 'غزل بنات كبير', 6.67, false, { noIntl: true, weightKg: 0.25 }),
  );
  items.forEach(it => {
    if (it.cat === 'platters') it.unit = 'plate';
    if (it.cat === 'piece' && !it.unit) it.unit = 'piece';
    if (it.cat === 'kilo') { it.unit = 'half'; it.weightKg = 0.5; it.addons = [size(HALF, KG_X2, KG_X3)]; }
    if (it.cat === 'baklawa') { it.unit = 'half'; it.weightKg = 0.5; it.addons = [size(HALF, KG_X2, KG_X3), ...tinBox]; }
    if (MAAMOUL_HALF[it.id]) { it.unit = 'kg'; it.weightKg = 1; it.addons = [size(KG1, halfOf(MAAMOUL_HALF[it.id])), ...tinBox]; }
    const f = FIX[it.id]; if (f) { const { name, ...rest } = f; Object.assign(it, rest); if (name) it.name = name; }
    if (it.unit === undefined) it.unit = null;
  });

  const banners = [
    { id: 'b1', img: 'img/gallery3.webp', title: { en: 'Baklawa by the tray', ar: 'بقلاوة بالصينية' }, sub: { en: 'Mixed trays from $11.11 / ½ kg', ar: 'صواني مشكلة من ١١.١١$ / نص كيلو' }, active: true, link: 'baklawa' },
    { id: 'b2', img: 'img/gallery2.webp', title: { en: 'Halawet El Jibn, fresh every morning', ar: 'حلاوة الجبن طازجة كل صباح' }, sub: { en: 'From 6 AM at Malla', ar: 'من ٦ صباحاً في الملا' }, active: true, link: 'platters' },
    { id: 'b3', img: 'img/gallery1.webp', title: { en: '10% off delivery orders', ar: 'خصم ١٠٪ على طلبات التوصيل' }, sub: { en: 'Applied automatically at checkout', ar: 'يُطبّق تلقائياً عند الدفع' }, active: true, link: 'knefeh' },
  ];

  const promos = [
    { code: 'QASR10', type: 'percent', value: 10, minOrder: 15, uses: 0, max: 500, active: true, note: { en: 'Launch offer', ar: 'عرض الإطلاق' } },
    { code: 'WELCOME', type: 'fixed', value: 3, minOrder: 10, uses: 0, max: 1000, firstOnly: true, active: true, note: { en: 'First order', ar: 'أول طلب' } },
    { code: 'EID25', type: 'percent', value: 25, minOrder: 50, uses: 0, max: 200, active: false, note: { en: 'Eid maamoul pre-orders', ar: 'طلبات معمول العيد' } },
  ];

  const rewards = [
    { id: 'r1', name: { en: 'Free Kaake Cheese', ar: 'كعكة جبنة مجاناً' }, points: 300, itemId: 1327 },
    { id: 'r2', name: { en: 'Free delivery', ar: 'توصيل مجاني' }, points: 150, type: 'delivery' },
    { id: 'r3', name: { en: '½ kg Baklawa Mix', ar: 'نص كيلو بقلاوة مشكل' }, points: 1100, itemId: 1380 },
  ];

  const settings = { pointsPerUsd: 10, cashbackPct: 5, welcomeBonus: 100, currency: 'USD', lbpRate: 89500, minBuild: 13, unverifiedLimit: 2, intlLive: false, driverMode: 'staff', drivers: [], driverMsg: '', dealsOn: false, loyaltyOn: false, cardOn: false, dhlLive: true, dhlMarkupPct: 0, dhlHandling: 0 };

  // ---- Shared order store (localStorage, shared by app + admin on the same device) ----
  const KEY = 'qasr_orders_v1';
  function load(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ---- Cloud store (Supabase) with local cache. Falls back to device-only mode when app/config.js is absent. ----
  const CFG = window.QASR_CONFIG || {};
  const sb = (CFG.url && CFG.anonKey && window.supabase) ? window.supabase.createClient(CFG.url, CFG.anonKey) : null;
  const cloud = !!sb;
  const emit = () => { try { document.dispatchEvent(new CustomEvent('qasr:sync')); } catch (e) {} };

  let ORDERS = load(KEY, null);
  if (!ORDERS) { ORDERS = []; save(KEY, ORDERS); }
  const toRow = o => ({ id: o.id, status: o.status, branch: o.branch, type: o.type, source: o.source || 'app',
    customer_phone: (o.customer && o.customer.phone) || null, customer_name: (o.customer && o.customer.name) || null,
    total: +o.total || 0, ts: o.ts, data: o });
  // Text typed by customers can never become HTML in the staff panel: angle brackets, double quotes and backticks are
  // swapped for look-alike characters when orders / customers are loaded (stored XSS protection, also done on the server).
  const SAFE_CH = { '<': '‹', '>': '›', '"': '”', '`': 'ʼ' };
  const safe = v => typeof v === 'string' ? v.replace(/[<>"`]/g, ch => SAFE_CH[ch]) : Array.isArray(v) ? v.map(safe) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, safe(x)])) : v;
  const fromRow = r => safe({ ...r.data, status: r.status, id: r.id });
  function mergeRows(rows) { (rows || []).forEach(r => { const o = fromRow(r); const i = ORDERS.findIndex(x => x.id === o.id); if (i >= 0) ORDERS[i] = o; else ORDERS.push(o); }); ORDERS.sort((a, b) => b.ts - a.ts); save(KEY, ORDERS); emit(); }
  // Payment links (type 'paylink', made in the panel) live in the orders table but are not food orders.
  function getOrders() { return ORDERS.filter(o => o.type !== 'paylink' && o.status !== 'awaiting_payment'); }   // unpaid card orders stay hidden until paid
  function getPayLinks() { return ORDERS.filter(o => o.type === 'paylink'); }
  function setOrders(o) { ORDERS = o; save(KEY, o); emit(); }
  // Customers place orders through the server (bot check + validation); resolves { ok, message }.
  async function placeOrder(order, tsToken) {
    let j = {}, r; try { r = await fetch('https://qasralhalaweyat.com/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order, ts: tsToken || null }) }); j = await r.json().catch(() => ({})); }
    catch (e) { return { ok: false, message: 'offline' }; }
    if (!r.ok || !j.ok) return { ok: false, message: j.message || j.error || ('error ' + r.status) };
    order.ts = j.ts || order.ts; ORDERS = [order, ...ORDERS.filter(x => x.id !== order.id)]; save(KEY, ORDERS); emit(); return { ok: true, points: j.points };
  }
  function addOrder(order) { ORDERS = [order, ...ORDERS]; save(KEY, ORDERS); emit();
    if (sb) sb.from('orders').insert(toRow(order)).then(({ error }) => { if (error) console.warn('order insert', error); else fetch('https://qasralhalaweyat.com/api/notify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: order.id }), keepalive: true }).catch(() => {}); });
    return order; }
  function updateOrder(id, patch) { ORDERS = ORDERS.map(x => x.id === id ? { ...x, ...patch } : x); save(KEY, ORDERS); emit();
    const o = ORDERS.find(x => x.id === id);
    if (sb && o) sb.from('orders').update(toRow(o)).eq('id', id).then(({ error }) => { if (error) console.warn('order update', error); });
    return ORDERS; }
  // Staff: load everything + live updates. Customer: only the ids this device placed.
  async function syncOrders(ids) {
    if (!sb) return;
    if (ids) { const { data: sess } = await sb.auth.getSession();
      if (sess && sess.session) { const { data, error } = await sb.from('orders').select('*').order('ts', { ascending: false }).limit(200); if (!error) { mergeRows(data); (data || []).forEach(r => { if (!ids.includes(r.id)) ids.push(r.id); }); save('qasr_my_orders', ids); } }
      if (!ids.length) return; const { data, error } = await sb.rpc('my_orders', { ids }); if (!error) mergeRows(data); return; }
    const { data, error } = await sb.from('orders').select('*').order('ts', { ascending: false }).limit(1000);
    if (!error) { ORDERS = data.map(fromRow); save(KEY, ORDERS); emit(); }
  }
  let liveCh = null;
  let cfgT = null;
  function subscribeOrders(ids) {
    if (!sb || liveCh) return;
    liveCh = sb.channel('orders-live').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, p => {
      if (p.eventType === 'DELETE') { const gone = p.old && p.old.id; if (gone) dropOrder(gone); return; }
      if (!p.new || !p.new.id) return; if (ids && !ids().includes(p.new.id)) return; mergeRows([p.new]);
    }).on('postgres_changes', { event: '*', schema: 'public', table: 'config' }, () => { clearTimeout(cfgT); cfgT = setTimeout(syncConfig, 400); }).subscribe();
  }

  function dropOrder(id) { if (!ORDERS.some(x => x.id === id)) return; ORDERS = ORDERS.filter(x => x.id !== id); save(KEY, ORDERS); emit(); }
  // Owner-only (enforced in the database): move an order to the voided archive / bring it back.
  async function voidOrder(id, reason) { const { error } = await sb.rpc('void_order', { p_id: id, p_reason: reason || null }); if (error) throw new Error(error.message); dropOrder(id); }
  async function restoreOrder(id) { const { error } = await sb.rpc('restore_order', { p_id: id }); if (error) throw new Error(error.message); await syncOrders(); }
  async function voidedOrders() { const { data, error } = await sb.from('voided_orders').select('id,reason,voided_by,voided_at,order_row').order('voided_at', { ascending: false }).limit(200); if (error) throw new Error(error.message); return data; }
  function driverUpdate(id, status, tok) { ORDERS = ORDERS.map(x => x.id === id ? { ...x, status } : x); save(KEY, ORDERS); emit();
    if (sb) sb.rpc('driver_update', { oid: id, new_status: status, tok: tok || '' }).then(({ error }) => { if (error) console.warn('driver update', error); }); }

  // ---- Config overrides: menu / branch / intl / settings (admin-editable) ----
  const CFG_KEYS = { menu: 'qasr_menu_overrides_v1', branch: 'qasr_branch_overrides_v1', intl: 'qasr_intl_v1', settings: 'qasr_settings', promo: 'qasr_promo_ov', banner: 'qasr_banner_ov', reward: 'qasr_reward_ov', category: 'qasr_cat_ov' };
  let ovCache = {}; const ov = kind => (ovCache[kind] ||= load(CFG_KEYS[kind], {}));
  function setOverride(kind, key, patch) { const m = ov(kind); m[key] = { ...(m[key] || {}), ...patch }; save(CFG_KEYS[kind], m); ovCache = {}; if (kind === 'intl') applyIntlCfg(); emit();
    if (sb) sb.from('config').upsert({ kind, key: String(key), data: m[key] }).then(({ error }) => { if (error) console.warn('config upsert', error); }); }
  async function syncConfig() {
    if (!sb) return; const { data, error } = await sb.from('config').select('*'); if (error) return;
    const maps = { menu: {}, branch: {}, intl: {}, settings: {}, promo: {}, banner: {}, reward: {}, category: {} };
    data.forEach(r => { if (maps[r.kind]) maps[r.kind][r.key] = r.data; });
    Object.keys(maps).forEach(k => { if (k === 'settings') { save(CFG_KEYS.settings, maps.settings.global || {}); Object.assign(settings, maps.settings.global || {}); } else save(CFG_KEYS[k], maps[k]); });
    ovCache = {}; applyIntlCfg(); emit();
  }
  // International rules the panel can change (minimum order, free shipping over) live in config intl/_cfg
  const INTL0 = { minOrderUsd: intl.minOrderUsd, freeOver: intl.freeOver };
  function applyIntlCfg() { const c = ov('intl')._cfg || {}; intl.minOrderUsd = c.minOrderUsd != null && isFinite(+c.minOrderUsd) ? +c.minOrderUsd : INTL0.minOrderUsd; intl.freeOver = c.freeOff ? Infinity : c.freeOver != null && isFinite(+c.freeOver) ? +c.freeOver : INTL0.freeOver; intl.freeOn = !c.freeOff; }
  const setIntlCfg = patch => setOverride('intl', '_cfg', patch);
  // Countries a customer can pick right now: switched on, while live DHL prices are on (or owner test mode). Shipping is always DHL's live price.
  const intlTest = () => { try { return !!localStorage.getItem('qasr_intl_test'); } catch (e) { return false; } };
  const shipCountries = () => liveCountries().filter(c => c.enabled && (settings.dhlLive || intlTest()));
  { const ls = load(CFG_KEYS.settings, {}); delete ls.global; Object.assign(settings, ls); }
  applyIntlCfg();
  const menuOverrides = () => ov('menu');
  const setMenuOverride = (id, patch) => setOverride('menu', id, patch);
  const liveItems = () => { const m = ov('menu'); const base = items.map(it => ({ ...it, ...(m[it.id] || {}) }));
    const extra = Object.entries(m).filter(([k, v]) => v && v.name && v.cat && !items.some(it => String(it.id) === String(k))).map(([k, v]) => ({ id: +k, img: null, available: true, popular: false, desc: { en: '', ar: '' }, weightKg: 0.5, price: 0, ...v }));
    const order = {}; liveCategories().forEach((c, i) => order[c.id] = i);
    return base.concat(extra).filter(it => !it.deleted).map((it, i) => ({ ...it, _i: i })).sort((a, b) => ((order[a.cat] ?? 99) - (order[b.cat] ?? 99)) || ((a.sort ?? a._i) - (b.sort ?? b._i))); };
  // Two menus from one catalog: the Lebanon menu and the International (shipping) menu each have their own
  // availability and the international one may have its own price (intlPrice). lbOff = not sold in Lebanon.
  const menuFor = mode => liveItems().map(it => mode === 'intl'
    ? { ...intlShape(it), available: !it.intlOff, lbPrice: it.price }
    : { ...it, available: it.available !== false && !it.lbOff });
  // Abroad everything is sold by the kilo in a standard box: no ½ kg size and no gift tin / ribbon. A per-½-kg price (baklawa)
  // becomes the 1 kg price. A price abroad set in the panel (intlPrice) is already the price per kg. Same rule on the server.
  const intlShape = it => { const own = it.intlPrice != null && it.intlPrice !== '' && isFinite(+it.intlPrice); let price = own ? +it.intlPrice : +it.price, weightKg = +it.weightKg || 0.5, unit = it.unit;
    let addons = (it.addons || []).filter(g => g.id !== 'pack'); const sz = addons.find(g => g.id === 'size'); const kg = sz && (sz.choices || []).find(c => c.id === 'kg1' || c.id === 'kg');
    if (kg) { const m = +kg.mult || 1; if (!own && it.unit !== 'kg') price = Math.round(price * m * 100) / 100; weightKg = Math.round(weightKg * m * 100) / 100;   /* a price already marked “per kg” is kept */ unit = 'kg'; addons = addons.filter(g => g.id !== 'size'); }
    return { ...it, price, weightKg, unit, addons }; };
  const liveCategories = () => { const m = ov('category'); const base = categories.map((c, i) => ({ ...c, order: i, ...(m[c.id] || {}) }));
    const extra = Object.entries(m).filter(([k, v]) => v && v.name && !categories.some(c => c.id === k)).map(([k, v]) => ({ id: k, intl: false, emoji: '🍯', order: 99, ...v }));
    return base.concat(extra).filter(c => !c.deleted).sort((a, b) => (a.order ?? 99) - (b.order ?? 99)); };
  const setCategoryOverride = (id, patch) => setOverride('category', id, patch);
  const branchOverrides = () => ov('branch');
  const setBranchOverride = (id, patch) => setOverride('branch', id, patch);
  const liveBranches = () => { const m = ov('branch'); return branches.map(b => ({ ...b, ...(m[b.id] || {}) })); };
  const setIntlOverride = (code, patch) => setOverride('intl', code, patch);
  // Built-in list + panel edits + entries created in the panel (override-only rows), minus deleted ones, in the panel's order.
  const mergeList = (defs, m, key, isNew) => defs.map(d => ({ ...d, ...(m[d[key]] || {}) }))
    .concat(Object.entries(m).filter(([k, v]) => v && !defs.some(d => String(d[key]) === k) && isNew(v)).map(([k, v]) => ({ [key]: k, ...v })))
    .filter(x => !x.deleted).map((x, i) => ({ ...x, _i: i })).sort((a, b) => (a.order ?? a._i) - (b.order ?? b._i));
  const livePromos = () => mergeList(promos, ov('promo'), 'code', v => v.type && v.value != null);
  const liveBanners = () => mergeList(banners, ov('banner'), 'id', v => v.title);
  const liveRewards = () => mergeList(rewards, ov('reward'), 'id', v => v.name && v.points != null);
  const setPromoOverride = (code, patch) => setOverride('promo', code, patch);
  const setBannerOverride = (id, patch) => setOverride('banner', id, patch);
  const setRewardOverride = (id, patch) => setOverride('reward', id, patch);
  const liveCountries = () => { const m = ov('intl'); return intl.countries.map(c => { const x = { ...c, ...(m[c.code] || {}) }; delete x.base; delete x.ratePerKg; return x; }); };
  // Settings are ONE row (config settings/global). Merge the change into the row as it is in the database right now —
  // never write a partial or stale copy (a partial write used to wipe other switches such as cardOn / dhlLive).
  const setSettings = patch => { Object.assign(settings, patch); const local = { ...load(CFG_KEYS.settings, {}), ...patch }; delete local.global; save(CFG_KEYS.settings, local); ovCache = {}; emit();
    if (sb) (async () => { const { data, error: e1 } = await sb.from('config').select('data').eq('kind', 'settings').eq('key', 'global').maybeSingle(); if (e1) { console.warn('settings read', e1); return; }
      const { error } = await sb.from('config').upsert({ kind: 'settings', key: 'global', data: { ...((data && data.data) || {}), ...patch } }); if (error) console.warn('settings upsert', error); })(); };

  // ---- Customers (phone = key) ----
  function upsertCustomer(c) { if (!sb || !c || !c.phone) return;
    // one customer, by phone, through a narrow RPC (direct table writes are closed since migration 0008)
    const { points, ...rest } = c;
    sb.rpc('upsert_customer', { c: { ...rest, source: c.source || 'app' } }).then(({ error }) => { if (error) console.warn('customer', error); }); }
  async function syncCustomers() { if (!sb) return []; const { data, error } = await sb.from('customers').select('*').order('updated_at', { ascending: false }).limit(2000); if (error) return []; save('qasr_customers', data.map(r => safe({ ...r.data, name: r.name, phone: r.phone, email: r.email, source: r.source, points: r.points, joined: r.data.joined || Date.parse(r.created_at) }))); emit(); return data.map(safe); }

  // ---- Staff auth ----
  const auth = {
    async isStaff() { if (!sb) return true; const { data, error } = await sb.rpc('is_staff'); return !error && data === true; },
    async user() { if (!sb) return { email: 'local@device' }; const { data } = await sb.auth.getSession(); return data.session ? data.session.user : null; },
    async signIn(email, password) { if (!sb) return { error: null }; return sb.auth.signInWithPassword({ email, password }); },
    async signOut() { if (!sb) return; try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {} try { await sb.auth.signOut({ scope: 'global' }); } catch (e) {} },
  };

  const STATUS = {
    received: { en: 'New', ar: 'جديد' }, accepted: { en: 'Accepted', ar: 'مقبول' }, preparing: { en: 'Preparing', ar: 'قيد التحضير' },
    ready: { en: 'Ready', ar: 'جاهز' }, onTheWay: { en: 'On the way', ar: 'بالطريق' }, delivered: { en: 'Delivered', ar: 'تم التوصيل' }, cancelled: { en: 'Cancelled', ar: 'ملغى' },
  };
  const isOpen = s => !['delivered', 'cancelled'].includes(s);

  const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2);

  return { branches, intl, categories, items, banners, promos, rewards, settings, STATUS, isOpen, money,
    getOrders, getPayLinks, setOrders, addOrder, placeOrder, updateOrder, liveItems, menuFor, setMenuOverride, menuOverrides, liveBranches, setBranchOverride, load, save,
    cloud, sb, intlOv: k => ov('intl')[k], driverUpdate, voidOrder, restoreOrder, voidedOrders, syncOrders, subscribeOrders, syncConfig, setIntlOverride, liveCountries, setSettings, upsertCustomer, syncCustomers, auth, livePromos, liveBanners, liveRewards, setPromoOverride, setBannerOverride, setRewardOverride, liveCategories, setCategoryOverride, setIntlCfg, shipCountries };
})();
