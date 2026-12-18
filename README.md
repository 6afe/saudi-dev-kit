# ⚖️ mizan

> **mizan** (ميزان — "balance / scales", for validation and VAT
> math that has to balance to the halala) is the new name of
> **saudi-dev-kit**. Same library, sharper name: install `@6afe/mizan`
> instead of `saudi-dev-kit`, and import from `"@6afe/mizan"`. The old
> `saudi-dev-kit` CLI command still works as an alias.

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
npm install @6afe/mizan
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
} from "@6afe/mizan";

normalizeSaudiPhone("٠٥٥ ١٢٣-٤٥٦٧");        // "+966551234567"
isValidSaudiIban("SA03 8000 0000 6080 1016 7519"); // true
parseSaudiIban("SA0380000000608010167519").bankCode; // "80"
isValidSaudiNationalId("1000000008");          // true (synthetic example)
addVat(100);                                   // 115
```

## ZATCA Phase 1 QR payload

```js
import { zatcaQrPayload, decodeZatcaQrPayload } from "@6afe/mizan";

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
| `classifySaudiId(text)` / `isValidSaudiId(text)` | `{ type: "national_id" \| "iqama", id }` for either kind of 10-digit ID; same checksum caveat |
| `maskSaudiId(text)` | `1*******08` for logs and display |
| `getSaudiBank(ibanOrCode)` | `{ code, name, nameAr }` from an IBAN or 2-digit bank code; small snapshot of major banks, `null` if unknown |
| `validateZatcaQrPayload(base64, expected?)` | Non-throwing Phase 1 structure check: `{ valid, errors, fields }` (no Phase 2 signature check) |
| `vatAmount(amount, rate = 0.15)` | VAT on a net amount, 2-decimal rounding |
| `addVat(amount, rate = 0.15)` | Total including VAT |
| `removeVat(total, rate = 0.15)` | Net amount from a VAT-inclusive total |
| `splitVat(amount, rate = 0.15)` | `{ net, vat, total }` that sums exactly |
| `zatcaQrPayload(fields)` | Base64 TLV payload for a Phase 1 QR code |
| `decodeZatcaQrPayload(base64)` | Decode a payload back into fields |
| `isValidSaudiCrNumber(text)` / `parseSaudiCrNumber(text)` | Commercial registration format; tells legacy CR from the unified national number (700…) |
| `isValidSaudiUnifiedNumber(text)` | Unified national number: 10 digits starting with 7 |
| `normalizeSaudiShortAddress(text)` / `parseSaudiShortAddress(text)` | National Address short code (`RAGI2929`): normalize, validate, split into letters + building number |
| `vatInvoiceTotals(items, options?)` | Per-line VAT invoice totals (discounts, VAT-inclusive prices) that sum exactly — feeds the ZATCA QR payload |
| `formatSar(amount, options?)` | Saudi riyal formatting: `١٬٢٣٤٫٥٠ ر.س.` / `SAR 1,234.50` |

TypeScript types are included. Works in Node ≥ 18 and modern browsers
(no Node-only APIs in the core).

## CLI

```bash
npx @6afe/mizan phone 0551234567
npx @6afe/mizan iban SA0380000000608010167519
npx @6afe/mizan id 1000000008
npx @6afe/mizan vat 100
npx @6afe/mizan qr --seller "متجر تجريبي" --vat-number 300000000000003 \
  --total 115 --vat-total 15
npx @6afe/mizan qr decode <base64>
npx @6afe/mizan qr verify <base64>   # exit code 1 if the payload is invalid
npx @6afe/mizan cr 7001234567
npx @6afe/mizan address RAGI2929
```

The former `saudi-dev-kit` command name is kept as an alias.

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

## What's new in 1.3.0

`classifySaudiId` / `maskSaudiId`, `getSaudiBank`, `validateZatcaQrPayload` and `mizan qr verify` — see the CHANGELOG.

## What's new in 1.2.0

**Renamed:** `saudi-dev-kit` is now **mizan** (ميزان, "balance /
scales"). Update your install/import to `@6afe/mizan`; the `mizan` CLI
is new, with `saudi-dev-kit` kept as a command alias.

New: commercial registration / unified national number checks
(`parseSaudiCrNumber` tells legacy CR from the 700… unified
number), National Address short codes (`parseSaudiShortAddress`),
`vatInvoiceTotals()` for exact per-line invoice math that feeds
the ZATCA QR payload, and `formatSar()` riyal formatting. CLI:
new `cr` and `address` commands. All validators remain
format/checksum only.
