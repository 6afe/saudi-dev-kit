import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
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
} from "../src/index.js";

/* Phone */

test("normalizeSaudiPhone accepts local 05 format", () => {
  assert.equal(normalizeSaudiPhone("0551234567"), "+966551234567");
});

test("normalizeSaudiPhone accepts +966, 00966, 966 and bare 5 prefixes", () => {
  for (const input of ["+966551234567", "00966551234567", "966551234567", "551234567"]) {
    assert.equal(normalizeSaudiPhone(input), "+966551234567", input);
  }
});

test("normalizeSaudiPhone accepts spaces, dashes and Arabic digits", () => {
  assert.equal(normalizeSaudiPhone("٠٥٥ ١٢٣-٤٥٦٧"), "+966551234567");
});

test("normalizeSaudiPhone rejects landlines and junk", () => {
  assert.equal(normalizeSaudiPhone("0112345678"), null);
  assert.equal(normalizeSaudiPhone("12345"), null);
  assert.equal(normalizeSaudiPhone("+971501234567"), null);
});

test("isValidSaudiPhone mirrors normalize", () => {
  assert.equal(isValidSaudiPhone("0551234567"), true);
  assert.equal(isValidSaudiPhone("055123456"), false);
  assert.equal(isValidSaudiPhone(551234567), false);
});

test("formatSaudiPhone international, local and e164", () => {
  assert.equal(formatSaudiPhone("0551234567"), "+966 55 123 4567");
  assert.equal(formatSaudiPhone("+966551234567", { format: "local" }), "055 123 4567");
  assert.equal(formatSaudiPhone("0551234567", { format: "e164" }), "+966551234567");
  assert.equal(formatSaudiPhone("nope"), null);
});

/* IBAN — SA03 8000 0000 6080 1016 7519 is the published registry example. */

const EXAMPLE_IBAN = "SA0380000000608010167519";

test("isValidSaudiIban accepts the registry example, spaced or compact", () => {
  assert.equal(isValidSaudiIban(EXAMPLE_IBAN), true);
  assert.equal(isValidSaudiIban("SA03 8000 0000 6080 1016 7519"), true);
  assert.equal(isValidSaudiIban(EXAMPLE_IBAN.toLowerCase()), true);
});

test("isValidSaudiIban rejects bad checksum, length and country", () => {
  assert.equal(isValidSaudiIban("SA0480000000608010167519"), false);
  assert.equal(isValidSaudiIban("SA038000000060801016751"), false);
  assert.equal(isValidSaudiIban("AE0380000000608010167519"), false);
  assert.equal(isValidSaudiIban("SA03800000006080101675190"), false);
});

test("formatIban groups by four", () => {
  assert.equal(formatIban(EXAMPLE_IBAN), "SA03 8000 0000 6080 1016 7519");
  assert.equal(formatIban("SA0480000000608010167519"), null);
});

test("parseSaudiIban extracts bank code and account", () => {
  assert.deepEqual(parseSaudiIban(EXAMPLE_IBAN), {
    country: "SA",
    checkDigits: "03",
    bankCode: "80",
    accountNumber: "000000608010167519",
    iban: EXAMPLE_IBAN,
  });
  assert.equal(parseSaudiIban("invalid"), null);
});

/* National ID / iqama — all numbers below are synthetic, generated
   from the checksum rule for testing; they are not real IDs. */

test("isValidSaudiNationalId accepts synthetic checksum-valid IDs", () => {
  assert.equal(isValidSaudiNationalId("1000000008"), true);
  assert.equal(isValidSaudiNationalId("1234567897"), true);
});

test("isValidSaudiNationalId rejects wrong check digit and iqama prefix", () => {
  assert.equal(isValidSaudiNationalId("1000000009"), false);
  assert.equal(isValidSaudiNationalId("2000000006"), false);
  assert.equal(isValidSaudiNationalId("123456789"), false);
  assert.equal(isValidSaudiNationalId("12345678901"), false);
});

test("isValidIqama accepts synthetic checksum-valid iqama numbers", () => {
  assert.equal(isValidIqama("2000000006"), true);
  assert.equal(isValidIqama("2345678904"), true);
});

test("isValidIqama rejects national ID prefix and bad checksum", () => {
  assert.equal(isValidIqama("1000000008"), false);
  assert.equal(isValidIqama("2000000007"), false);
});

test("ID validators accept Arabic digits and separators", () => {
  assert.equal(isValidSaudiNationalId("١٠٠٠٠٠٠٠٠٨"), true);
  assert.equal(isValidIqama("2000 0000 06"), true);
  assert.equal(isValidSaudiNationalId(null), false);
});

/* VAT */

test("vatAmount, addVat and removeVat at 15%", () => {
  assert.equal(vatAmount(100), 15);
  assert.equal(addVat(100), 115);
  assert.equal(removeVat(115), 100);
});

test("VAT rounding to 2 decimals", () => {
  assert.equal(vatAmount(99.99), 15);
  assert.equal(addVat(33.33), 38.33);
  assert.equal(removeVat(38.33), 33.33);
});

test("VAT custom rate", () => {
  assert.equal(addVat(200, 0.05), 210);
  assert.equal(removeVat(210, 0.05), 200);
});

test("splitVat parts sum to total", () => {
  const { net, vat, total } = splitVat(99.99);
  assert.equal(net, 99.99);
  assert.equal(Math.round((net + vat) * 100), Math.round(total * 100));
});

test("VAT rejects invalid input", () => {
  assert.throws(() => addVat("100"), TypeError);
  assert.throws(() => vatAmount(100, -0.15), TypeError);
});

/* ZATCA QR */

const FIELDS = {
  sellerName: "متجر تجريبي",
  vatNumber: "300000000000003",
  timestamp: "2026-12-17T10:30:00Z",
  total: 115,
  vatTotal: 15,
};

test("zatcaQrPayload round-trips through decode", () => {
  const payload = zatcaQrPayload(FIELDS);
  assert.deepEqual(decodeZatcaQrPayload(payload), {
    sellerName: "متجر تجريبي",
    vatNumber: "300000000000003",
    timestamp: "2026-12-17T10:30:00Z",
    total: "115.00",
    vatTotal: "15.00",
  });
});

test("zatcaQrPayload TLV structure: tag/length bytes, UTF-8 lengths", () => {
  const bytes = Buffer.from(zatcaQrPayload(FIELDS), "base64");
  assert.equal(bytes[0], 1); // tag 1
  assert.equal(bytes[1], Buffer.byteLength("متجر تجريبي", "utf8")); // 21 bytes, 11 chars
  assert.equal(bytes[1], 21);
  const tag2 = 2 + bytes[1];
  assert.equal(bytes[tag2], 2);
  assert.equal(bytes[tag2 + 1], 15);
});

test("zatcaQrPayload matches the published ZATCA example vector", () => {
  // Example from ZATCA's e-invoicing guideline material.
  const payload = zatcaQrPayload({
    sellerName: "Bobs Records",
    vatNumber: "310122393500003",
    timestamp: "2022-04-25T15:30:00Z",
    total: 1000,
    vatTotal: 150,
  });
  assert.equal(
    payload,
    "AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA==",
  );
});

test("decodeZatcaQrPayload decodes the published example vector", () => {
  const decoded = decodeZatcaQrPayload(
    "AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA==",
  );
  assert.equal(decoded.sellerName, "Bobs Records");
  assert.equal(decoded.vatNumber, "310122393500003");
  assert.equal(decoded.total, "1000.00");
});

test("zatcaQrPayload accepts Date timestamps and string amounts", () => {
  const payload = zatcaQrPayload({
    ...FIELDS,
    timestamp: new Date("2026-12-17T10:30:00.000Z"),
    total: "287.50",
    vatTotal: "37.50",
  });
  const decoded = decodeZatcaQrPayload(payload);
  assert.equal(decoded.timestamp, "2026-12-17T10:30:00Z");
  assert.equal(decoded.total, "287.50");
});

test("zatcaQrPayload validates VAT number and amounts", () => {
  assert.throws(() => zatcaQrPayload({ ...FIELDS, vatNumber: "123" }), TypeError);
  assert.throws(() => zatcaQrPayload({ ...FIELDS, total: -1 }), TypeError);
  assert.throws(() => zatcaQrPayload({ ...FIELDS, sellerName: " " }), TypeError);
  assert.throws(() => zatcaQrPayload({ ...FIELDS, timestamp: "not a date" }), TypeError);
});

test("decodeZatcaQrPayload rejects malformed payloads", () => {
  assert.throws(() => decodeZatcaQrPayload("not base64!"), TypeError);
  assert.throws(() => decodeZatcaQrPayload(Buffer.from([1, 10, 65]).toString("base64")), TypeError);
  // Only tag 1 present: missing required tags.
  assert.throws(
    () => decodeZatcaQrPayload(Buffer.from([1, 1, 65]).toString("base64")),
    TypeError,
  );
});

test("decodeZatcaQrPayload surfaces extra Phase 2 tags", () => {
  const phase1 = Buffer.from(zatcaQrPayload(FIELDS), "base64");
  const extra = Buffer.from([6, 3, 97, 98, 99]); // tag 6 = "abc"
  const decoded = decodeZatcaQrPayload(Buffer.concat([phase1, extra]).toString("base64"));
  assert.deepEqual(decoded.extraTags, [{ tag: 6, value: "abc" }]);
});

/* CLI */

const CLI = fileURLToPath(new URL("../bin/saudi-dev-kit.js", import.meta.url));
const run = (...args) => execFileSync("node", [CLI, ...args], { encoding: "utf8" }).trim();

test("CLI phone, iban, id and vat commands", () => {
  assert.equal(run("phone", "0551234567"), "+966 55 123 4567");
  assert.equal(run("phone", "0551234567", "--local"), "055 123 4567");
  assert.match(run("iban", EXAMPLE_IBAN), /bank code: 80/);
  assert.match(run("id", "1000000008"), /Valid national ID/);
  assert.match(run("vat", "100"), /total: 115\.00/);
  assert.match(run("vat", "115", "--remove"), /net: 100\.00/);
});

test("CLI qr encodes and decodes", () => {
  const payload = run(
    "qr", "--seller", "متجر تجريبي", "--vat-number", "300000000000003",
    "--timestamp", "2026-12-17T10:30:00Z", "--total", "115", "--vat-total", "15",
  );
  assert.equal(payload, zatcaQrPayload(FIELDS));
  const decoded = JSON.parse(run("qr", "decode", payload));
  assert.equal(decoded.sellerName, "متجر تجريبي");
});

test("CLI exits non-zero on invalid input", () => {
  assert.throws(() => run("phone", "123"));
  assert.throws(() => run("iban", "SA00"));
});
