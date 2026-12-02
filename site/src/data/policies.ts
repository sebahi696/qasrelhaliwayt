// Website policies (Terms of sale, Refunds & cancellations, Privacy). Edit the text here; pages render it in EN/AR.
// Last reviewed: 2 Dec 2026 — business rules to confirm with the owner are marked in the handover notes, not on the page.
export type Sec = { h: string; p: string[] };
export const seller = {
  en: 'Qasr Al Halaweyat Al Arabiya – Bilal El Masri & Partner (limited partnership), Commercial Register Beirut no. 1010675, VAT no. 2113750-601. Address: Fawaz Building, ground floor, Al Malla, Beirut, Lebanon. Phone 01 745 752 · WhatsApp +961 3 215 616 · info@qasralhalaweyat.com',
  ar: 'شركة قصر الحلويات العربية – بلال المصري وشريكه (توصية بسيطة)، السجل التجاري بيروت رقم 1010675، الرقم الضريبي 2113750-601. العنوان: بناية فواز، الطابق الأرضي، الملا، بيروت، لبنان. هاتف 01 745 752 · واتساب 616 215 3 961+ · info@qasralhalaweyat.com',
};
export const updated = { en: 'Last updated: 2 December 2026', ar: 'آخر تحديث: ٢ كانون الأول ٢٠٢٦' };

export const terms: Record<'en' | 'ar', Sec[]> = {
  en: [
    { h: 'Who we are', p: ['These terms apply to orders placed on qasralhalaweyat.com and in the Qasr Al Halaweyat app. The seller is:', '{seller}'] },
    { h: 'Orders', p: ['Your order is a request to buy. It is confirmed when the branch accepts it — you will see “Accepted” in your order tracking.', 'We may decline or cancel an order (for example if an item is unavailable, the address is outside our delivery area, or the order looks fraudulent). If you already paid, you get a full refund.'] },
    { h: 'Prices and payment', p: ['Prices are in US dollars and are shown, with any delivery fee, before you place the order.', 'You can pay cash on delivery or pickup, or by card (Visa / Mastercard). Card payments are processed securely by our bank partner areeba / Cybersource — we never see or store your card number. Your bank may apply its own exchange or card fees.', 'If a price shown is clearly wrong because of an error, we will contact you before preparing the order; you may then cancel at no cost.'] },
    { h: 'Delivery and pickup in Lebanon', p: ['We deliver within the areas served by each branch. The delivery fee depends on the distance from the branch and is shown at checkout. Delivery times are estimates.', 'Please make sure someone can receive the order at the address and phone number you give. If we cannot reach you, we may return the order to the branch.'] },
    { h: 'International shipping', p: ['International orders are shipped by DHL Express from Beirut. Shipping cost and delivery time depend on the destination and weight and are shown at checkout.', 'Customs duties and taxes in the destination country, if any, are paid by the recipient. Please check that your country allows food imports of this kind.', 'See also our International shipping page.'] },
    { h: 'Food, freshness and allergens', p: ['Our sweets are made fresh and contain or may contain nuts (pistachio, walnut, cashew, almond), milk and dairy, gluten (wheat), eggs and sesame. If you have an allergy, contact the branch before ordering.', 'Store and eat products as advised on the packaging or by our staff. Fresh items such as knefeh and cream-filled sweets are best eaten the same day.'] },
    { h: 'Loyalty points and promo codes', p: ['When the loyalty program is on, you earn points on delivered orders and can use them for rewards shown in the app. Points have no cash value, cannot be transferred or exchanged for money, and are given back if an order using them is cancelled.', 'We may change or end the loyalty program and promo codes at any time; rewards already in a placed order are honoured.'] },
    { h: 'Cancellations and refunds', p: ['See our Refunds & cancellations policy.'] },
    { h: 'Responsibility', p: ['We are responsible for preparing and delivering your order with care. We are not responsible for delays caused by events outside our control (for example road closures, weather or security events) or by incorrect address details.', 'Nothing in these terms limits your rights under Lebanese consumer protection law (Law 659/2005).'] },
    { h: 'Law and contact', p: ['These terms are governed by Lebanese law; the courts of Beirut are competent. Questions or complaints: info@qasralhalaweyat.com or WhatsApp +961 3 215 616.'] },
  ],
  ar: [
    { h: 'من نحن', p: ['تنطبق هذه الشروط على الطلبات عبر موقع qasralhalaweyat.com وتطبيق قصر الحلويات. البائع هو:', '{seller}'] },
    { h: 'الطلبات', p: ['طلبك هو طلب شراء، ويُعتبر مؤكَّداً عندما يقبله الفرع — ستظهر عبارة «تم القبول» في تتبّع الطلب.', 'يحق لنا رفض أو إلغاء طلب (مثلاً إذا كان صنف غير متوفر، أو العنوان خارج منطقة التوصيل، أو بدا الطلب احتيالياً). إذا كنت قد دفعت، تسترد المبلغ كاملاً.'] },
    { h: 'الأسعار والدفع', p: ['الأسعار بالدولار الأميركي وتُعرض مع رسم التوصيل قبل تأكيد الطلب.', 'يمكنك الدفع نقداً عند التسليم أو الاستلام، أو بالبطاقة (فيزا / ماستركارد). تتم معالجة الدفع بالبطاقة بشكل آمن عبر شريكنا المصرفي areeba / Cybersource — لا نرى رقم بطاقتك ولا نحفظه. قد يطبّق مصرفك رسوم صرف أو رسوماً خاصة به.', 'إذا ظهر سعر خاطئ بشكل واضح بسبب خطأ، نتواصل معك قبل تحضير الطلب، ويمكنك عندها الإلغاء دون أي كلفة.'] },
    { h: 'التوصيل والاستلام في لبنان', p: ['نوصّل ضمن المناطق التي يخدمها كل فرع. يعتمد رسم التوصيل على المسافة من الفرع ويظهر عند الدفع. أوقات التوصيل تقديرية.', 'يرجى التأكد من وجود من يستلم الطلب على العنوان ورقم الهاتف المذكورين. إذا تعذّر الوصول إليك، قد نعيد الطلب إلى الفرع.'] },
    { h: 'الشحن الدولي', p: ['تُشحن الطلبات الدولية عبر DHL Express من بيروت. تعتمد كلفة الشحن ومدته على الوجهة والوزن وتظهر عند الدفع.', 'الرسوم الجمركية والضرائب في بلد الوجهة، إن وُجدت، يدفعها المستلم. يرجى التأكد من أن بلدك يسمح باستيراد هذا النوع من المأكولات.', 'راجع أيضاً صفحة الشحن الدولي.'] },
    { h: 'المأكولات والطزاجة ومسبّبات الحساسية', p: ['تُحضَّر حلوياتنا طازجة وتحتوي أو قد تحتوي على مكسرات (فستق حلبي، جوز، كاجو، لوز)، حليب ومشتقاته، غلوتين (قمح)، بيض وسمسم. إذا كانت لديك حساسية، تواصل مع الفرع قبل الطلب.', 'يُرجى حفظ المنتجات وتناولها حسب الإرشادات على العلبة أو من فريقنا. يُفضَّل تناول الأصناف الطازجة مثل الكنافة والحلويات بالقشطة في اليوم نفسه.'] },
    { h: 'نقاط الولاء وأكواد الخصم', p: ['عندما يكون برنامج الولاء مفعّلاً، تكسب نقاطاً على الطلبات المُسلَّمة ويمكنك استخدامها للمكافآت الظاهرة في التطبيق. لا قيمة نقدية للنقاط، ولا يمكن تحويلها أو استبدالها بمال، وتُعاد إليك إذا أُلغي طلب استُخدمت فيه.', 'يحق لنا تعديل برنامج الولاء وأكواد الخصم أو إيقافها في أي وقت؛ وتُحترم المكافآت الموجودة في طلب سبق تأكيده.'] },
    { h: 'الإلغاء والاسترداد', p: ['راجع سياسة الاسترداد والإلغاء.'] },
    { h: 'المسؤولية', p: ['نتحمّل مسؤولية تحضير طلبك وتوصيله بعناية. لا نتحمّل مسؤولية التأخير الناتج عن ظروف خارجة عن إرادتنا (مثل إقفال الطرقات أو الطقس أو الأوضاع الأمنية) أو عن خطأ في تفاصيل العنوان.', 'لا شيء في هذه الشروط يحدّ من حقوقك بموجب قانون حماية المستهلك اللبناني (القانون 659/2005).'] },
    { h: 'القانون والتواصل', p: ['تخضع هذه الشروط للقانون اللبناني، وتكون محاكم بيروت هي المختصة. للأسئلة أو الشكاوى: info@qasralhalaweyat.com أو واتساب 616 215 3 961+.'] },
  ],
};

export const refunds: Record<'en' | 'ar', Sec[]> = {
  en: [
    { h: 'Cancelling an order', p: ['You can cancel free of charge until the branch accepts your order. Call or WhatsApp the branch as soon as possible.', 'Scheduled orders can be changed or cancelled free of charge up to 12 hours before the scheduled time.', 'Because our sweets are prepared fresh for you, an order cannot be cancelled once the branch has started preparing it, unless we made a mistake.'] },
    { h: 'Something wrong with your order', p: ['If an item is missing, wrong, damaged or not fresh, tell us within 24 hours of delivery or pickup (48 hours after DHL delivery for international orders) by WhatsApp +961 3 215 616 or info@qasralhalaweyat.com. Please include your order number and a photo.', 'We will replace the item with your next delivery or refund it, as you prefer.'] },
    { h: 'Returns', p: ['For food safety, we cannot take back food that was delivered correctly and in good condition.'] },
    { h: 'International orders', p: ['If a parcel arrives damaged or is lost by DHL, we will reship it or refund it.', 'We cannot refund shipping or products when a parcel is delayed or refused because of customs rules in the destination country, an incorrect address, or the recipient not being available.'] },
    { h: 'How refunds are paid', p: ['Card payments are refunded to the same card. It usually takes 5–14 business days to appear, depending on your bank.', 'Cash orders are refunded in cash at the branch or as a credit on your next order, as you prefer.', 'Loyalty points used on a cancelled or refunded order are given back to your account.'] },
    { h: 'Contact', p: ['{seller}'] },
  ],
  ar: [
    { h: 'إلغاء الطلب', p: ['يمكنك الإلغاء مجاناً إلى أن يقبل الفرع طلبك. اتصل بالفرع أو راسله عبر واتساب بأسرع وقت.', 'يمكن تعديل الطلبات المجدولة أو إلغاؤها مجاناً حتى ١٢ ساعة قبل الموعد المحدد.', 'بما أن حلوياتنا تُحضَّر طازجة لك، لا يمكن إلغاء الطلب بعد أن يبدأ الفرع بتحضيره، إلا إذا كان الخطأ منّا.'] },
    { h: 'مشكلة في طلبك', p: ['إذا كان هناك صنف ناقص أو خاطئ أو متضرر أو غير طازج، أخبرنا خلال ٢٤ ساعة من التسليم أو الاستلام (٤٨ ساعة من تسليم DHL للطلبات الدولية) عبر واتساب 616 215 3 961+ أو info@qasralhalaweyat.com، مع رقم الطلب وصورة.', 'نستبدل الصنف مع توصيلتك القادمة أو نردّ ثمنه، حسب ما تفضّل.'] },
    { h: 'الإرجاع', p: ['حفاظاً على سلامة الغذاء، لا يمكننا استرجاع مأكولات تم تسليمها بشكل صحيح وبحالة جيدة.'] },
    { h: 'الطلبات الدولية', p: ['إذا وصل الطرد متضرراً أو فقدته DHL، نعيد شحنه أو نردّ المبلغ.', 'لا يمكننا ردّ كلفة الشحن أو المنتجات إذا تأخر الطرد أو رُفض بسبب قوانين الجمارك في بلد الوجهة، أو بسبب عنوان خاطئ، أو عدم توفّر المستلم.'] },
    { h: 'طريقة ردّ المبلغ', p: ['يُردّ الدفع بالبطاقة إلى البطاقة نفسها، ويظهر عادةً خلال ٥ إلى ١٤ يوم عمل حسب مصرفك.', 'تُردّ الطلبات النقدية نقداً في الفرع أو كرصيد على طلبك التالي، حسب ما تفضّل.', 'تُعاد نقاط الولاء المستخدمة في طلب أُلغي أو رُدّ ثمنه إلى حسابك.'] },
    { h: 'التواصل', p: ['{seller}'] },
  ],
};

export const privacy: Record<'en' | 'ar', Sec[]> = {
  en: [
    { h: 'What we collect', p: ['Only what an order needs: your name, phone number, email, delivery address and map location, and your order history. If you sign in with Google, we receive your name, email and profile picture from Google.'] },
    { h: 'How we use it', p: ['To prepare, confirm, deliver and track your order, to contact you about it, and to keep your loyalty points. We never sell your data.'] },
    { h: 'Who we share it with', p: ['Only the partners needed to fulfil your order: our drivers and DHL (delivery), areeba / Cybersource (card payments — we never see or store your card number), Supabase (our secure database), Cloudflare (website hosting and protection against fake orders) and Google (only if you choose Google sign-in). Maps use OpenStreetMap.'] },
    { h: 'Your choices', p: ['You can ask us to correct or delete your account and its data at any time by emailing info@qasralhalaweyat.com.'] },
    { h: 'Cookies and storage', p: ['The website uses no advertising cookies. Your cart, language and saved addresses are kept in your browser. Cloudflare may use a security check to tell people from bots when you place an order.'] },
    { h: 'Contact', p: ['{seller}'] },
  ],
  ar: [
    { h: 'ما الذي نجمعه', p: ['فقط ما يحتاجه الطلب: اسمك ورقم هاتفك وبريدك وعنوان التوصيل وموقعه على الخريطة، وسجل طلباتك. إذا سجّلت الدخول عبر Google، نتلقى منها اسمك وبريدك وصورتك.'] },
    { h: 'كيف نستخدمه', p: ['لتحضير طلبك وتأكيده وتوصيله وتتبّعه، والتواصل معك بشأنه، والاحتفاظ بنقاط الولاء. لا نبيع بياناتك أبداً.'] },
    { h: 'مع من نشاركه', p: ['فقط مع الشركاء اللازمين لتنفيذ طلبك: سائقونا وDHL (التوصيل)، areeba / Cybersource (الدفع بالبطاقة — لا نرى رقم بطاقتك ولا نحفظه)، Supabase (قاعدة بياناتنا الآمنة)، Cloudflare (استضافة الموقع والحماية من الطلبات الوهمية) وGoogle (فقط إذا اخترت الدخول عبر Google). تستخدم الخرائط OpenStreetMap.'] },
    { h: 'خياراتك', p: ['يمكنك طلب تصحيح أو حذف حسابك وبياناته في أي وقت عبر البريد info@qasralhalaweyat.com.'] },
    { h: 'ملفات تعريف الارتباط والتخزين', p: ['لا يستخدم الموقع ملفات تعريف إعلانية. تُحفظ سلتك ولغتك وعناوينك في متصفحك. قد تستخدم Cloudflare فحصاً أمنياً للتمييز بين الأشخاص والبرامج الآلية عند تقديم الطلب.'] },
    { h: 'التواصل', p: ['{seller}'] },
  ],
};
