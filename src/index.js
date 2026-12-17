/**
 * saudi-dev-kit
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
};
