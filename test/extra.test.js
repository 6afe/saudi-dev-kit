import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatSaudiPhone,
  isValidSaudiIban,
  parseSaudiIban,
  isValidSaudiNationalId,
  splitVat,
  addVat,
  zatcaQrPayload,
  decodeZatcaQrPayload,
} from "../src/index.js";

test("formatSaudiPhone rejects unknown format option", () => {
  assert.throws(() => formatSaudiPhone("0551234567", { format: "fancy" }), TypeError);
});

test("IBAN accepts Arabic digits", () => {
  assert.equal(isValidSaudiIban("SA٠٣٨٠٠٠٠٠٠٠٦٠٨٠١٠١٦٧٥١٩"), true);
});

test("parseSaudiIban accepts spaced input", () => {
  assert.equal(parseSaudiIban("SA03 8000 0000 6080 1016 7519").bankCode, "80");
});

test("changing any single ID digit breaks the checksum", () => {
  const valid = "1234567897";
  for (let i = 1; i < 10; i++) {
    const mutated =
      valid.slice(0, i) + String((Number(valid[i]) + 1) % 10) + valid.slice(i + 1);
    assert.equal(isValidSaudiNationalId(mutated), false, mutated);
  }
});

test("VAT handles zero", () => {
  assert.deepEqual(splitVat(0), { net: 0, vat: 0, total: 0 });
  assert.equal(addVat(0), 0);
});

test("zatcaQrPayload rejects seller names over 255 UTF-8 bytes", () => {
  assert.throws(
    () =>
      zatcaQrPayload({
        sellerName: "م".repeat(200),
        vatNumber: "300000000000003",
        timestamp: "2026-12-17T10:30:00Z",
        total: 115,
        vatTotal: 15,
      }),
    RangeError,
  );
});

test("zatcaQrPayload converts timestamps with offsets to UTC", () => {
  const payload = zatcaQrPayload({
    sellerName: "Test Store",
    vatNumber: "300000000000003",
    timestamp: "2026-12-17T13:30:00+03:00",
    total: 115,
    vatTotal: 15,
  });
  assert.equal(decodeZatcaQrPayload(payload).timestamp, "2026-12-17T10:30:00Z");
});

test("decodeZatcaQrPayload tolerates whitespace in the payload", () => {
  const payload = zatcaQrPayload({
    sellerName: "Test Store",
    vatNumber: "300000000000003",
    timestamp: "2026-12-17T10:30:00Z",
    total: 115,
    vatTotal: 15,
  });
  const spaced = payload.replace(/(.{8})/g, "$1 ");
  assert.equal(decodeZatcaQrPayload(spaced).sellerName, "Test Store");
});
