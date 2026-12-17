# Changelog

## 1.2.1

- Published as `@6afe/mizan` (npm blocked the unscoped name for similarity).


## 1.2.0

- **Renamed:** `saudi-dev-kit` is now **mizan** (ميزان,
  "balance / scales" — validation and VAT that must balance).
  Install/import `mizan`; the `mizan` CLI is new and the old
  `saudi-dev-kit` command remains as an alias. The GitHub
  repository keeps its original name.
- New: `isValidSaudiCrNumber` / `isValidSaudiUnifiedNumber` /
  `parseSaudiCrNumber` (legacy CR vs unified national number),
  `normalizeSaudiShortAddress` / `isValidSaudiShortAddress` /
  `parseSaudiShortAddress` (National Address short code),
  `vatInvoiceTotals` (exact per-line invoice totals), and
  `formatSar`.
- CLI: new `cr` and `address` commands.

## 1.1.0

- New validators: `normalizeSaudiLandline` / `isValidSaudiLandline`,
  `isValidSaudiPostalCode`, `isValidSaudiVatNumber` (15 digits,
  starts/ends with 3; `zatcaQrPayload` now enforces this format).
- New display masking: `maskSaudiPhone`, `maskIban`.
- Phone normalization tolerates the trunk 0 after the country code
  (`+966 055...`).
- VAT rounding is symmetric for negative amounts (credit notes).
- CLI: `--help` exits 0; `--version` flag added.

## 1.0.0

- Initial release.
- Saudi mobile numbers: `normalizeSaudiPhone`, `isValidSaudiPhone`,
  `formatSaudiPhone` (Arabic digits accepted).
- Saudi IBAN: `isValidSaudiIban` (mod-97), `formatIban`,
  `parseSaudiIban` with bank-code extraction.
- National ID / iqama format + check-digit validation:
  `isValidSaudiNationalId`, `isValidIqama`.
- VAT math at 15% by default: `vatAmount`, `addVat`, `removeVat`,
  `splitVat`.
- ZATCA Phase 1 e-invoice QR payloads: `zatcaQrPayload` and
  `decodeZatcaQrPayload` (TLV + Base64, UTF-8 lengths).
- CLI (`npx saudi-dev-kit phone|iban|id|vat|qr`), TypeScript types,
  browser demo, Arabic README.
