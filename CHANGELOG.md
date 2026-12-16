# Changelog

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
