# saudi-dev-kit

Dependency-free validation and formatting utilities Saudi developers
repeatedly need, for JavaScript and TypeScript: mobile numbers, IBANs,
national ID / iqama checksums, VAT math, and **ZATCA Phase 1 e-invoice
QR payloads** (TLV + Base64). Includes a CLI.

> **Honest scope:** every validator here checks *format and checksum
> only*. A passing result does **not** prove that a phone number,
> IBAN, national ID, iqama, or VAT number exists, is active, or
> belongs to anyone. The national ID / iqama checksum is
> community-documented, not an officially published specification.
> This library is not tax or legal advice; verify ZATCA requirements
> against the current regulations at zatca.gov.sa.

## Install

```bash
npm install saudi-dev-kit
```

## Usage

```js
import {
  normalizeSaudiPhone,
  isValidSaudiIban,
  parseSaudiIban,
  isValidSaudiNationalId,
  addVat,
  zatcaQrPayload,
} from "saudi-dev-kit";

normalizeSaudiPhone("٠٥٥ ١٢٣-٤٥٦٧");        // "+966551234567"
isValidSaudiIban("SA03 8000 0000 6080 1016 7519"); // true
parseSaudiIban("SA0380000000608010167519").bankCode; // "80"
isValidSaudiNationalId("1000000008");          // true (synthetic example)
addVat(100);                                   // 115
```

## ZATCA Phase 1 QR payload

```js
import { zatcaQrPayload, decodeZatcaQrPayload } from "saudi-dev-kit";

const payload = zatcaQrPayload({
  sellerName: "متجر تجريبي",
  vatNumber: "300000000000003",       // 15 digits
  timestamp: "2026-12-17T10:30:00Z",  // ISO 8601; offsets are converted to UTC
  total: 115.0,                       // invoice total including VAT
  vatTotal: 15.0,                     // VAT total
});
// payload is the Base64 TLV string to embed in your QR code image.
// Render it with any QR library, e.g. `qrcode`.

decodeZatcaQrPayload(payload);
// { sellerName: "متجر تجريبي", vatNumber: "300000000000003",
//   timestamp: "2026-12-17T10:30:00Z", total: "115.00", vatTotal: "15.00" }
```

Tags 1–5 are encoded in order (seller name, VAT number, timestamp,
total with VAT, VAT total); length bytes count UTF-8 bytes, so Arabic
seller names are measured correctly. Phase 2 cryptographic tags (6–9)
require ZATCA onboarding and signing and are out of scope; the decoder
surfaces them under `extraTags` when present.

## API

| Function | Description |
| --- | --- |
| `normalizeSaudiPhone(text)` | Saudi mobile to `+9665XXXXXXXX`, Arabic digits accepted; `null` if invalid |
| `isValidSaudiPhone(text)` | Well-formed Saudi mobile check |
| `formatSaudiPhone(text, {format})` | `+966 55 123 4567` / `055 123 4567` / E.164 |
| `isValidSaudiIban(text)` | SA IBAN structure (24 chars) + mod-97 checksum |
| `formatIban(text)` | Groups of four for display |
| `parseSaudiIban(text)` | `{ country, checkDigits, bankCode, accountNumber, iban }` |
| `isValidSaudiNationalId(text)` | 10 digits, starts with 1, check digit valid |
| `isValidIqama(text)` | 10 digits, starts with 2, check digit valid |
| `vatAmount(amount, rate = 0.15)` | VAT on a net amount, 2-decimal rounding |
| `addVat(amount, rate = 0.15)` | Total including VAT |
| `removeVat(total, rate = 0.15)` | Net amount from a VAT-inclusive total |
| `splitVat(amount, rate = 0.15)` | `{ net, vat, total }` that sums exactly |
| `zatcaQrPayload(fields)` | Base64 TLV payload for a Phase 1 QR code |
| `decodeZatcaQrPayload(base64)` | Decode a payload back into fields |

TypeScript types are included. Works in Node ≥ 18 and modern browsers
(no Node-only APIs in the core).

## CLI

```bash
npx saudi-dev-kit phone 0551234567
npx saudi-dev-kit iban SA0380000000608010167519
npx saudi-dev-kit id 1000000008
npx saudi-dev-kit vat 100
npx saudi-dev-kit qr --seller "متجر تجريبي" --vat-number 300000000000003 \
  --total 115 --vat-total 15
npx saudi-dev-kit qr decode <base64>
```

## Demo

Open [`examples/demo.html`](examples/demo.html) through any static
server (e.g. `npx serve .`) to try the functions in the browser.

## Development

```bash
npm test   # node --test, no dependencies to install
```

Issues and pull requests are welcome — see
[CONTRIBUTING.md](CONTRIBUTING.md). Please never include real national
IDs, iqama numbers, IBANs, or phone numbers in issues or tests; use
synthetic examples only.

## License

[MIT](LICENSE)

## What's new in 1.1.0

Landline validation (`normalizeSaudiLandline`), postal codes
(`isValidSaudiPostalCode`), VAT registration numbers
(`isValidSaudiVatNumber` — 15 digits starting and ending with 3),
and display masking (`maskSaudiPhone`, `maskIban`) for logs and UIs.
All validators remain format/checksum only.
