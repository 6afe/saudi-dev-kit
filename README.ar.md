# saudi-dev-kit

مكتبة جافاسكربت/تايب سكربت بدون أي اعتمادات، تجمع الأدوات اللي يحتاجها
المطور السعودي باستمرار: أرقام الجوال، الآيبان، التحقق من رقم الهوية
والإقامة، حسابات ضريبة القيمة المضافة، وتوليد حمولة رمز QR للفوترة
الإلكترونية (المرحلة الأولى من هيئة الزكاة والضريبة والجمارك ZATCA)
بصيغة TLV + Base64، مع أداة سطر أوامر.

> **تنبيه صادق:** كل دوال التحقق هنا تفحص *الصيغة ورقم التحقق فقط*.
> النتيجة الصحيحة لا تعني أن الرقم موجود فعليًا أو نشط أو يخص شخصًا
> معينًا. خوارزمية رقم تحقق الهوية/الإقامة موثقة مجتمعيًا وليست
> مواصفة رسمية منشورة. هذه المكتبة ليست استشارة ضريبية أو قانونية؛
> تحقق من متطلبات الهيئة الحالية من zatca.gov.sa.

## التثبيت

```bash
npm install saudi-dev-kit
```

## مثال

```js
import { normalizeSaudiPhone, addVat, zatcaQrPayload } from "saudi-dev-kit";

normalizeSaudiPhone("٠٥٥ ١٢٣-٤٥٦٧"); // "+966551234567"
addVat(100);                          // 115

const payload = zatcaQrPayload({
  sellerName: "متجر تجريبي",
  vatNumber: "300000000000003",
  timestamp: "2026-12-17T10:30:00Z",
  total: 115,
  vatTotal: 15,
});
// payload هي سلسلة Base64 الجاهزة لوضعها داخل صورة QR
```

## الدوال

| الدالة | الوصف |
| --- | --- |
| `normalizeSaudiPhone` | توحيد رقم الجوال إلى ‎+9665XXXXXXXX‎ مع قبول الأرقام العربية |
| `isValidSaudiPhone` / `formatSaudiPhone` | التحقق من الجوال وتنسيقه للعرض |
| `isValidSaudiIban` / `formatIban` / `parseSaudiIban` | الآيبان السعودي: تحقق mod-97، تنسيق، واستخراج رمز البنك |
| `isValidSaudiNationalId` / `isValidIqama` | التحقق من صيغة ورقم تحقق الهوية (تبدأ بـ1) والإقامة (تبدأ بـ2) |
| `vatAmount` / `addVat` / `removeVat` / `splitVat` | حسابات ضريبة القيمة المضافة (15% افتراضيًا) |
| `zatcaQrPayload` / `decodeZatcaQrPayload` | توليد وفك حمولة QR للفوترة الإلكترونية (المرحلة الأولى) |

أنواع TypeScript مضمنة، وتعمل في Node 18+ والمتصفحات الحديثة.

## سطر الأوامر

```bash
npx saudi-dev-kit phone 0551234567
npx saudi-dev-kit vat 100
npx saudi-dev-kit qr --seller "متجر تجريبي" --vat-number 300000000000003 --total 115 --vat-total 15
```

## الترخيص

[MIT](LICENSE)
