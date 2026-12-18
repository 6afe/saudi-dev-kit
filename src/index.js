/**
 * mizan (formerly saudi-dev-kit)
 * Dependency-free validation and formatting utilities Saudi developers
 * repeatedly need: mobile numbers, IBANs, national ID / iqama checksums,
 * VAT math, and ZATCA Phase 1 e-invoice QR payloads (TLV + Base64).
 *
 * Important: every validator here checks format and checksum only.
 * A passing result does NOT prove that a phone number, IBAN, national
 * ID, iqama, or VAT number exists, is active, or belongs to anyone.
 */

/** Convert Arabic-Indic (٠-٩) and Eastern Arabic (۰-۹) digits to 0-9. */
function toWesternDigits(text) {
  return String(text)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function assertString(value, name = "value") {
  if (typeof value !== "string") throw new TypeError(`${name} must be a string`);
  return value;
}

/* ------------------------------------------------------------------ */
/* Saudi mobile numbers                                                */
/* ------------------------------------------------------------------ */

/**
 * Normalize a Saudi mobile number to E.164 form (+9665XXXXXXXX).
 * Accepts 05…, 5…, 966…, 00966…, +966… prefixes, spaces, dashes,
 * parentheses, and Arabic digits. Returns null when the input is not
 * a Saudi mobile number (landlines are rejected).
 */
export function normalizeSaudiPhone(text) {
  let digits = toWesternDigits(assertString(text, "phone")).replace(/[\s\-()]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  // Tolerate the trunk 0 after the country code: +966 055... -> +966 55...
  if (/^9660\d{9}$/.test(digits)) digits = `966${digits.slice(4)}`;
  if (digits.startsWith("0")) digits = `966${digits.slice(1)}`;
  if (!digits.startsWith("966") && digits.length === 9) digits = `966${digits}`;
  return /^9665\d{8}$/.test(digits) ? `+${digits}` : null;
}

/** True when the input is a well-formed Saudi mobile number. */
export function isValidSaudiPhone(text) {
  return typeof text === "string" && normalizeSaudiPhone(text) !== null;
}

/**
 * Format a Saudi mobile number for display.
 * format: "international" (default) -> "+966 55 123 4567"
 *         "local"                   -> "055 123 4567"
 *         "e164"                    -> "+966551234567"
 * Returns null for invalid numbers.
 */
export function formatSaudiPhone(text, options = {}) {
  const normalized = normalizeSaudiPhone(text);
  if (!normalized) return null;
  const national = normalized.slice(4); // 5XXXXXXXX
  const grouped = `${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
  switch (options.format ?? "international") {
    case "e164":
      return normalized;
    case "local":
      return `0${grouped}`;
    case "international":
      return `+966 ${grouped}`;
    default:
      throw new TypeError('format must be "international", "local", or "e164"');
  }
}

/* ------------------------------------------------------------------ */
/* Saudi IBAN                                                          */
/* ------------------------------------------------------------------ */

function compactIban(text) {
  return toWesternDigits(assertString(text, "iban"))
    .replace(/[\s-]/g, "")
    .toUpperCase();
}

/** ISO 13616 mod-97 check over a compact IBAN string. */
function ibanMod97(iban) {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const char of rearranged) {
    const value = char >= "A" && char <= "Z" ? String(char.charCodeAt(0) - 55) : char;
    for (const digit of value) {
      remainder = (remainder * 10 + (digit.charCodeAt(0) - 48)) % 97;
    }
  }
  return remainder;
}

/**
 * True when the input is a structurally valid Saudi IBAN:
 * "SA" + 2 check digits + 2-digit bank code + 18-digit account number
 * (24 characters), passing the ISO 13616 mod-97 checksum.
 * This does not prove the account exists.
 */
export function isValidSaudiIban(text) {
  if (typeof text !== "string") return false;
  const iban = compactIban(text);
  return /^SA\d{22}$/.test(iban) && ibanMod97(iban) === 1;
}

/**
 * Format an IBAN in groups of four for display.
 * Returns null when the input is not a valid Saudi IBAN.
 */
export function formatIban(text) {
  if (!isValidSaudiIban(text)) return null;
  return compactIban(text).replace(/(.{4})/g, "$1 ").trim();
}

/**
 * Parse a Saudi IBAN into its parts, or null when invalid:
 * { country, checkDigits, bankCode, accountNumber, iban }
 * bankCode is the 2-digit Saudi bank identifier (e.g. "80").
 */
export function parseSaudiIban(text) {
  if (!isValidSaudiIban(text)) return null;
  const iban = compactIban(text);
  return {
    country: iban.slice(0, 2),
    checkDigits: iban.slice(2, 4),
    bankCode: iban.slice(4, 6),
    accountNumber: iban.slice(6),
    iban,
  };
}

/**
 * Saudi bank identifiers (characters 5-6 of the IBAN). A small,
 * hand-maintained snapshot of major banks — informational only.
 * Banks merge and rename; unknown codes return null, never a guess.
 */
const SAUDI_BANKS = {
  "05": { name: "Alinma Bank", nameAr: "مصرف الإنماء" },
  "10": { name: "Saudi National Bank", nameAr: "البنك الأهلي السعودي" },
  "15": { name: "Bank Albilad", nameAr: "بنك البلاد" },
  "20": { name: "Riyad Bank", nameAr: "بنك الرياض" },
  "30": { name: "Arab National Bank", nameAr: "البنك العربي الوطني" },
  "45": { name: "SAB (formerly SABB)", nameAr: "البنك السعودي الأول" },
  "55": { name: "Banque Saudi Fransi", nameAr: "البنك السعودي الفرنسي" },
  "60": { name: "Bank AlJazira", nameAr: "بنك الجزيرة" },
  "65": { name: "Saudi Investment Bank", nameAr: "البنك السعودي للاستثمار" },
  "80": { name: "Al Rajhi Bank", nameAr: "مصرف الراجحي" },
};

/**
 * Look up a bank from a valid Saudi IBAN or a 2-digit bank code.
 * Returns { code, name, nameAr } or null (invalid input or a bank
 * not in the built-in list). Informational; never proof of ownership.
 */
export function getSaudiBank(ibanOrCode) {
  if (typeof ibanOrCode !== "string") return null;
  const t = toWesternDigits(ibanOrCode).trim();
  const code = /^\d{2}$/.test(t) ? t : parseSaudiIban(t)?.bankCode;
  const bank = code && SAUDI_BANKS[code];
  return bank ? { code, ...bank } : null;
}

/* ------------------------------------------------------------------ */
/* National ID and iqama                                               */
/* ------------------------------------------------------------------ */

/**
 * Luhn-style check digit used by Saudi national ID / iqama numbers:
 * over the first nine digits, double the digits at even indices
 * (0, 2, 4, 6, 8), subtract 9 from any doubled value over 9, sum
 * everything, and require (sum + check digit) % 10 === 0.
 *
 * Note: this checksum rule is community-documented and matches the
 * widely used validators; it is not an officially published
 * specification. It catches typos — it does not prove an ID was
 * issued, is active, or belongs to the person presenting it.
 */
function saudiIdChecksumOk(digits) {
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let d = digits.charCodeAt(i) - 48;
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return (sum + (digits.charCodeAt(9) - 48)) % 10 === 0;
}

function compactId(text) {
  if (typeof text !== "string") return null;
  const digits = toWesternDigits(text).replace(/[\s-]/g, "");
  return /^\d{10}$/.test(digits) ? digits : null;
}

/**
 * True when the input is a well-formed Saudi national ID:
 * 10 digits, starting with 1, with a valid check digit.
 * Format/checksum only — not proof the ID exists.
 */
export function isValidSaudiNationalId(text) {
  const digits = compactId(text);
  return digits !== null && digits.startsWith("1") && saudiIdChecksumOk(digits);
}

/**
 * True when the input is a well-formed iqama number:
 * 10 digits, starting with 2, with a valid check digit.
 * Format/checksum only — not proof the iqama exists.
 */
export function isValidIqama(text) {
  const digits = compactId(text);
  return digits !== null && digits.startsWith("2") && saudiIdChecksumOk(digits);
}

/**
 * Classify a 10-digit Saudi identity number. Returns
 * { type: "national_id" | "iqama", id } when it has a valid shape and
 * check digit, otherwise null. Handy for forms with one field that
 * accepts either a citizen ID or a resident iqama. Arabic digits,
 * spaces and dashes are accepted. Format/checksum only — not proof
 * the number was issued or belongs to anyone.
 */
export function classifySaudiId(text) {
  const digits = compactId(text);
  if (digits === null || !saudiIdChecksumOk(digits)) return null;
  if (digits[0] === "1") return { type: "national_id", id: digits };
  if (digits[0] === "2") return { type: "iqama", id: digits };
  return null;
}

/** True for a well-formed national ID or iqama (see classifySaudiId). */
export function isValidSaudiId(text) {
  return classifySaudiId(text) !== null;
}

/**
 * Mask a national ID / iqama for display or logs, keeping the first
 * digit and the last two: "1000000008" -> "1*******08". Returns null
 * when the input is not a valid ID.
 */
export function maskSaudiId(text) {
  const c = classifySaudiId(text);
  return c ? `${c.id[0]}${"*".repeat(7)}${c.id.slice(8)}` : null;
}

/* ------------------------------------------------------------------ */
/* Landlines, postal codes, VAT registration numbers, masking         */
/* ------------------------------------------------------------------ */

const LANDLINE_AREA_CODES = ["11", "12", "13", "14", "16", "17"];

/**
 * Normalize a Saudi landline to E.164 (+9661XXXXXXXX). Accepts
 * 011/012/013/014/016/017 area codes with 0, 966, 00966 or +966
 * prefixes, spaces/dashes and Arabic digits. Returns null otherwise.
 * Format only — does not prove the line exists.
 */
export function normalizeSaudiLandline(text) {
  let digits = toWesternDigits(assertString(text, "phone")).replace(/[\s\-()]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^9660\d{9}$/.test(digits)) digits = `966${digits.slice(4)}`;
  if (digits.startsWith("0")) digits = `966${digits.slice(1)}`;
  if (!digits.startsWith("966") && digits.length === 9) digits = `966${digits}`;
  const match = /^966(1\d)(\d{7})$/.exec(digits);
  return match && LANDLINE_AREA_CODES.includes(match[1]) ? `+${digits}` : null;
}

/** True when the input is a well-formed Saudi landline number. */
export function isValidSaudiLandline(text) {
  return typeof text === "string" && normalizeSaudiLandline(text) !== null;
}

/**
 * True for a well-formed Saudi postal code: 5 digits, first digit
 * 1-8 (postal region). Arabic digits accepted. Format only.
 */
export function isValidSaudiPostalCode(text) {
  if (typeof text !== "string") return false;
  return /^[1-8]\d{4}$/.test(toWesternDigits(text).replace(/\s/g, ""));
}

/**
 * True for a well-formed Saudi VAT registration number: 15 digits,
 * starting and ending with 3 (the ZATCA-issued format). Arabic
 * digits and spaces accepted. Format only — verify registration
 * status with ZATCA before relying on it.
 */
export function isValidSaudiVatNumber(text) {
  if (typeof text !== "string") return false;
  return /^3\d{13}3$/.test(toWesternDigits(text).replace(/\s/g, ""));
}

/**
 * Mask a Saudi mobile for display/logs: "+966 55 *** **67".
 * Returns null for invalid numbers. Keeps prefix + last 2 digits.
 */
export function maskSaudiPhone(text) {
  const normalized = normalizeSaudiPhone(text);
  if (!normalized) return null;
  return `+966 ${normalized.slice(4, 6)} *** **${normalized.slice(-2)}`;
}

/**
 * Mask a Saudi IBAN for display/logs, keeping country, bank code and
 * the last 4 digits: "SA03 8000 **** **** **** 7519".
 * Returns null for invalid IBANs.
 */
export function maskIban(text) {
  if (!isValidSaudiIban(text)) return null;
  const iban = compactIban(text);
  return `${iban.slice(0, 4)} ${iban.slice(4, 8)} **** **** **** ${iban.slice(-4)}`;
}

/* ------------------------------------------------------------------ */
/* VAT                                                                 */
/* ------------------------------------------------------------------ */

function assertAmount(value, name = "amount") {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
  return value;
}

function assertRate(rate) {
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0) {
    throw new TypeError("rate must be a non-negative finite number");
  }
  return rate;
}

/** Round to 2 decimals (halves away from zero for positive amounts). */
function round2(value) {
  // Halves away from zero, so negative amounts (credit notes) round
  // symmetrically with positive ones.
  const scaled = Math.abs(value) * 100;
  return (Math.sign(value) * Math.round(scaled + 1e-9)) / 100;
}

/** VAT amount on a net (VAT-exclusive) amount. Default rate 15%. */
export function vatAmount(amount, rate = 0.15) {
  return round2(assertAmount(amount) * assertRate(rate));
}

/** Total including VAT, from a net amount. Default rate 15%. */
export function addVat(amount, rate = 0.15) {
  return round2(assertAmount(amount) * (1 + assertRate(rate)));
}

/** Net amount, from a VAT-inclusive total. Default rate 15%. */
export function removeVat(total, rate = 0.15) {
  return round2(assertAmount(total, "total") / (1 + assertRate(rate)));
}

/**
 * Split a net amount into { net, vat, total }, rounded to 2 decimals
 * so that net + vat === total exactly at cent precision.
 */
export function splitVat(amount, rate = 0.15) {
  const net = round2(assertAmount(amount));
  const vat = vatAmount(net, rate);
  return { net, vat, total: round2(net + vat) };
}

/* ------------------------------------------------------------------ */
/* ZATCA Phase 1 e-invoice QR payload                                  */
/* ------------------------------------------------------------------ */

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function bytesToBase64(bytes) {
  if (typeof Buffer !== "undefined") return Buffer.from(bytes).toString("base64");
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(base64, "base64"));
  const binary = atob(base64);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function tlv(tag, value) {
  const bytes = encoder.encode(value);
  if (bytes.length > 255) {
    throw new RangeError(`ZATCA field ${tag} exceeds 255 UTF-8 bytes`);
  }
  return [tag, bytes.length, ...bytes];
}

function formatMoney(value, name) {
  const number = typeof value === "string" ? Number(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number) || number < 0) {
    throw new TypeError(`${name} must be a non-negative number`);
  }
  return number.toFixed(2);
}

function formatTimestamp(timestamp) {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError("timestamp must be a valid Date or ISO 8601 string");
  }
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/**
 * Build the Base64 TLV payload for a ZATCA Phase 1 e-invoice QR code.
 *
 * Tags: 1 seller name, 2 VAT registration number (15 digits),
 * 3 timestamp (ISO 8601, UTC), 4 invoice total including VAT,
 * 5 VAT total. Lengths count UTF-8 bytes, so Arabic seller names
 * are measured correctly.
 *
 * This produces the payload string to embed in a QR code; rendering
 * the QR image is up to your QR library. Phase 2 cryptographic tags
 * (6-9) are out of scope — they require ZATCA onboarding and signing.
 */
export function zatcaQrPayload({ sellerName, vatNumber, timestamp, total, vatTotal }) {
  assertString(sellerName, "sellerName");
  if (!sellerName.trim()) throw new TypeError("sellerName must not be empty");
  const vat = toWesternDigits(assertString(vatNumber, "vatNumber")).replace(/\s/g, "");
  if (!isValidSaudiVatNumber(vat)) {
    throw new TypeError(
      "vatNumber must be a 15-digit Saudi VAT number (starting and ending with 3)",
    );
  }
  const bytes = new Uint8Array([
    ...tlv(1, sellerName),
    ...tlv(2, vat),
    ...tlv(3, formatTimestamp(timestamp)),
    ...tlv(4, formatMoney(total, "total")),
    ...tlv(5, formatMoney(vatTotal, "vatTotal")),
  ]);
  return bytesToBase64(bytes);
}

/**
 * Decode a ZATCA QR payload (Base64 TLV) back into its fields:
 * { sellerName, vatNumber, timestamp, total, vatTotal }
 * total and vatTotal are returned as the encoded decimal strings.
 * Unknown extra tags (e.g. Phase 2 tags 6-9) are returned under
 * `extraTags` as { tag, value } with value decoded as UTF-8 when
 * possible, otherwise as a hex string. Throws on malformed input.
 */
export function decodeZatcaQrPayload(base64) {
  assertString(base64, "base64");
  const cleaned = base64.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 !== 0) {
    throw new TypeError("input is not valid Base64");
  }
  const bytes = base64ToBytes(cleaned);
  const fields = {};
  const extraTags = [];
  const names = { 1: "sellerName", 2: "vatNumber", 3: "timestamp", 4: "total", 5: "vatTotal" };

  let offset = 0;
  while (offset < bytes.length) {
    if (offset + 2 > bytes.length) throw new TypeError("truncated TLV record");
    const tag = bytes[offset];
    const length = bytes[offset + 1];
    const start = offset + 2;
    if (start + length > bytes.length) throw new TypeError("truncated TLV value");
    const valueBytes = bytes.subarray(start, start + length);
    let value;
    try {
      value = decoder.decode(valueBytes);
    } catch {
      value = [...valueBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    if (names[tag]) fields[names[tag]] = value;
    else extraTags.push({ tag, value });
    offset = start + length;
  }
  for (const name of Object.values(names)) {
    if (!(name in fields)) throw new TypeError(`missing ZATCA tag for ${name}`);
  }
  return extraTags.length ? { ...fields, extraTags } : fields;
}

/**
 * Check a ZATCA Phase 1 QR payload without throwing. Returns
 * { valid, errors, fields } — `fields` is the decoded payload when it
 * could be decoded. Checks the VAT number format, an ISO 8601
 * timestamp, non-negative decimal amounts, and vatTotal <= total.
 * Phase 1 structure only: it does not verify Phase 2 signatures or
 * that the invoice is real. Optionally pass `expected`
 * ({ sellerName, vatNumber, total, vatTotal }) to compare fields.
 */
export function validateZatcaQrPayload(base64, expected = {}) {
  const errors = [];
  let fields;
  try {
    fields = decodeZatcaQrPayload(base64);
  } catch (error) {
    return { valid: false, errors: [error.message], fields: null };
  }
  if (!isValidSaudiVatNumber(fields.vatNumber)) {
    errors.push("vatNumber is not a 15-digit Saudi VAT number (3…3)");
  }
  const ts = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
  if (!ts.test(fields.timestamp) || Number.isNaN(new Date(fields.timestamp).getTime())) {
    errors.push("timestamp is not a valid ISO 8601 date-time with timezone");
  }
  const money = /^\d+(\.\d{1,2})?$/;
  for (const key of ["total", "vatTotal"]) {
    if (!money.test(fields[key])) errors.push(`${key} is not a non-negative decimal amount`);
  }
  if (money.test(fields.total) && money.test(fields.vatTotal) &&
      Number(fields.vatTotal) > Number(fields.total)) {
    errors.push("vatTotal is greater than total");
  }
  for (const key of ["sellerName", "vatNumber", "total", "vatTotal"]) {
    if (expected[key] === undefined) continue;
    const want = typeof expected[key] === "number" ? expected[key].toFixed(2) : String(expected[key]);
    if (want !== fields[key]) errors.push(`${key} does not match the expected value`);
  }
  return { valid: errors.length === 0, errors, fields };
}

/* ------------------------------------------------------------------ */
/* Commercial registration (CR) / unified national number              */
/* ------------------------------------------------------------------ */

function compactCr(text) {
  if (typeof text !== "string") return null;
  const digits = toWesternDigits(text).replace(/[\s-]/g, "");
  return /^[1-9]\d{9}$/.test(digits) ? digits : null;
}

/**
 * True for a well-formed Saudi commercial registration number:
 * 10 digits. Legacy CR numbers (e.g. 1010… for Riyadh, 4030… for
 * Jeddah) and the current unified national number (700…, starting
 * with 7) are both accepted; use parseSaudiCrNumber to tell them
 * apart. Arabic digits, spaces and dashes are accepted. Format
 * only — there is no public checksum, and this does not prove the
 * registration exists; verify it with the Ministry of Commerce.
 */
export function isValidSaudiCrNumber(text) {
  return compactCr(text) !== null;
}

/**
 * True for a Saudi unified national number (الرقم الوطني الموحد):
 * 10 digits starting with 7 — since the 2025 Commercial Register
 * Law, the establishment's sole identifier, replacing the legacy
 * CR number. Format only.
 */
export function isValidSaudiUnifiedNumber(text) {
  const digits = compactCr(text);
  return digits !== null && digits.startsWith("7");
}

/**
 * Parse a CR / unified number into
 * { number, kind: "unified" | "legacy", isUnified }, or null when
 * the input is not 10 digits. Format only.
 */
export function parseSaudiCrNumber(text) {
  const number = compactCr(text);
  if (!number) return null;
  const isUnified = number.startsWith("7");
  return { number, kind: isUnified ? "unified" : "legacy", isUnified };
}

/* ------------------------------------------------------------------ */
/* National Address short code (العنوان المختصر)                      */
/* ------------------------------------------------------------------ */

/**
 * Normalize a Saudi National Address short code to its canonical
 * 8-character form: 4 Latin letters + 4-digit building number,
 * e.g. "RAGI2929". Lowercase, a space/dash between the halves, and
 * Arabic digits are accepted. Returns null for anything else.
 * Format only — it does not prove the address is registered;
 * only SPL (Saudi Post) can resolve a code to a full address.
 */
export function normalizeSaudiShortAddress(text) {
  if (typeof text !== "string") return null;
  const code = toWesternDigits(text).replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z]{4}\d{4}$/.test(code) ? code : null;
}

/** True when the input is a well-formed National Address short code. */
export function isValidSaudiShortAddress(text) {
  return normalizeSaudiShortAddress(text) !== null;
}

/**
 * Parse a short code into its documented positions:
 * { code, letters, buildingNumber, regionCode, branchCode,
 *   divisionCode, uniqueCode }
 * The first three letters encode region/branch/division in SPL's
 * internal tables (not published, so they cannot be decoded to a
 * city here); the digits are the building number. Null if invalid.
 */
export function parseSaudiShortAddress(text) {
  const code = normalizeSaudiShortAddress(text);
  if (!code) return null;
  return {
    code,
    letters: code.slice(0, 4),
    buildingNumber: code.slice(4),
    regionCode: code[0],
    branchCode: code[1],
    divisionCode: code[2],
    uniqueCode: code[3],
  };
}

/* ------------------------------------------------------------------ */
/* VAT invoice totals                                                  */
/* ------------------------------------------------------------------ */

/**
 * Totals for a VAT invoice from its line items, rounded per line
 * to 2 decimals so the lines always sum exactly to the totals —
 * the numbers a ZATCA QR payload needs (`total`, `vatTotal`).
 *
 * items: [{ quantity = 1, unitPrice, discount?, discountRate? }]
 *   discount is a pre-VAT amount for the whole line;
 *   discountRate is a fraction of the line (0.1 = 10%). Not both.
 * options: { rate = 0.15, pricesIncludeVat = false }
 *   With pricesIncludeVat, unitPrice is VAT-inclusive; discount is
 *   still a pre-VAT amount.
 *
 * Returns { lines, subtotal, discountTotal, netTotal, vatTotal,
 * total, rate } where each line is { index, quantity, unitPrice,
 * discount, net, vat, total } and subtotal - discountTotal ===
 * netTotal, netTotal + vatTotal === total (exact at 2 decimals).
 */
export function vatInvoiceTotals(items, options = {}) {
  if (!Array.isArray(items)) throw new TypeError("items must be an array");
  const rate = assertRate(options.rate ?? 0.15);
  const includeVat = Boolean(options.pricesIncludeVat);
  const lines = items.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new TypeError(`items[${index}] must be an object`);
    }
    const quantity = item.quantity ?? 1;
    if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0) {
      throw new TypeError(`items[${index}].quantity must be a positive finite number`);
    }
    const unitPrice = assertAmount(item.unitPrice, `items[${index}].unitPrice`);
    if (item.discount !== undefined && item.discountRate !== undefined) {
      throw new TypeError(`items[${index}]: pass discount or discountRate, not both`);
    }
    const grossNet = includeVat
      ? removeVat(quantity * unitPrice, rate)
      : round2(quantity * unitPrice);
    let discount = 0;
    if (item.discount !== undefined) {
      discount = round2(assertAmount(item.discount, `items[${index}].discount`));
    } else if (item.discountRate !== undefined) {
      const dr = item.discountRate;
      if (typeof dr !== "number" || !Number.isFinite(dr) || dr < 0 || dr > 1) {
        throw new TypeError(`items[${index}].discountRate must be between 0 and 1`);
      }
      discount = round2(grossNet * dr);
    }
    if (discount < 0) {
      throw new TypeError(`items[${index}].discount must not be negative`);
    }
    const net = round2(grossNet - discount);
    const vat = vatAmount(net, rate);
    return {
      index, quantity, unitPrice, discount, net, vat,
      total: round2(net + vat),
    };
  });
  const sum = (key) => round2(lines.reduce((acc, l) => acc + l[key], 0));
  const netTotal = sum("net");
  const discountTotal = sum("discount");
  const vatTotal = sum("vat");
  return {
    lines,
    subtotal: round2(netTotal + discountTotal),
    discountTotal,
    netTotal,
    vatTotal,
    total: round2(netTotal + vatTotal),
    rate,
  };
}

/**
 * Format an amount in Saudi riyals (SAR) for display:
 *   formatSar(1234.5)                  -> "١٬٢٣٤٫٥٠ ر.س." (ar-SA)
 *   formatSar(1234.5, { locale: "en-SA" }) -> "SAR 1,234.50"
 * Extra Intl.NumberFormat options can be passed through, e.g.
 * { minimumFractionDigits: 0 }.
 */
export function formatSar(amount, options = {}) {
  assertAmount(amount);
  const { locale = "ar-SA", ...rest } = options;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "SAR",
    ...rest,
  }).format(amount);
}

export default {
  normalizeSaudiPhone,
  isValidSaudiPhone,
  formatSaudiPhone,
  isValidSaudiIban,
  formatIban,
  parseSaudiIban,
  isValidSaudiNationalId,
  isValidIqama,
  vatAmount,
  addVat,
  removeVat,
  splitVat,
  zatcaQrPayload,
  decodeZatcaQrPayload,
  normalizeSaudiLandline,
  isValidSaudiLandline,
  isValidSaudiPostalCode,
  isValidSaudiVatNumber,
  maskSaudiPhone,
  maskIban,
  isValidSaudiCrNumber,
  isValidSaudiUnifiedNumber,
  parseSaudiCrNumber,
  normalizeSaudiShortAddress,
  isValidSaudiShortAddress,
  parseSaudiShortAddress,
  vatInvoiceTotals,
  formatSar,
  classifySaudiId,
  isValidSaudiId,
  maskSaudiId,
  getSaudiBank,
  validateZatcaQrPayload,
};
