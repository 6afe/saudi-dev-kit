import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import {
  normalizeSaudiPhone, normalizeSaudiLandline, isValidSaudiLandline,
  isValidSaudiPostalCode, isValidSaudiVatNumber, maskSaudiPhone,
  maskIban, splitVat, zatcaQrPayload,
} from "../src/index.js";

test("phone tolerates trunk 0 after country code", () => {
  assert.equal(normalizeSaudiPhone("+966 055 123 4567"), "+966551234567");
  assert.equal(normalizeSaudiPhone("009660551234567"), "+966551234567");
});

test("landline normalization and validation", () => {
  assert.equal(normalizeSaudiLandline("011 234 5678"), "+966112345678");
  assert.equal(normalizeSaudiLandline("+966 13 234 5678"), "+966132345678");
  assert.equal(isValidSaudiLandline("0551234567"), false); // mobile, not landline
  assert.equal(normalizeSaudiLandline("0152345678"), null); // unknown area code
});

test("postal code and VAT number formats", () => {
  assert.equal(isValidSaudiPostalCode("11564"), true);
  assert.equal(isValidSaudiPostalCode("١١٥٦٤"), true);
  assert.equal(isValidSaudiPostalCode("01564"), false);
  assert.equal(isValidSaudiPostalCode("1156"), false);
  assert.equal(isValidSaudiVatNumber("300000000000003"), true);
  assert.equal(isValidSaudiVatNumber("300000000000004"), false);
  assert.throws(() => zatcaQrPayload({
    sellerName: "x", vatNumber: "100000000000001",
    timestamp: "2026-01-01T00:00:00Z", total: 115, vatTotal: 15,
  }), TypeError);
});

test("masking for display", () => {
  assert.equal(maskSaudiPhone("0551234567"), "+966 55 *** **67");
  assert.equal(maskSaudiPhone("nope"), null);
  assert.equal(maskIban("SA0380000000608010167519"),
    "SA03 8000 **** **** **** 7519");
  assert.equal(maskIban("SA0380000000608010167518"), null);
});

test("VAT rounding is symmetric for negative amounts", () => {
  assert.deepEqual(splitVat(-100), { net: -100, vat: -15, total: -115 });
  assert.equal(splitVat(0.1).total, 0.12);
});

test("CLI --help exits 0 and --version prints version", () => {
  const bin = fileURLToPath(new URL("../bin/saudi-dev-kit.js", import.meta.url));
  execFileSync(process.execPath, [bin, "--help"], { encoding: "utf8" });
  const out = execFileSync(process.execPath, [bin, "--version"], { encoding: "utf8" });
  assert.equal(out.trim(), JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version);
});
