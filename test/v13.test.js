import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mizan, {
  classifySaudiId, isValidSaudiId, maskSaudiId, getSaudiBank,
  validateZatcaQrPayload, zatcaQrPayload,
} from "../src/index.js";

const bin = fileURLToPath(new URL("../bin/saudi-dev-kit.js", import.meta.url));
const run = (...args) => execFileSync(process.execPath, [bin, ...args], { encoding: "utf8" });

test("classifySaudiId tells national ID from iqama", () => {
  assert.deepEqual(classifySaudiId("1000000008"), { type: "national_id", id: "1000000008" });
  assert.equal(classifySaudiId("2000000006")?.type, "iqama");
  assert.equal(classifySaudiId("١٠٠٠-٠٠٠٠٠٨")?.id, "1000000008"); // Arabic digits + dash
});

test("classifySaudiId rejects bad checksum, wrong prefix, wrong type", () => {
  assert.equal(classifySaudiId("1000000009"), null);
  assert.equal(classifySaudiId("3000000000"), null);
  assert.equal(classifySaudiId("100000000"), null);
  assert.equal(classifySaudiId(1000000008), null);
  assert.equal(classifySaudiId(null), null);
  assert.equal(isValidSaudiId("1000000008"), true);
  assert.equal(isValidSaudiId("1000000009"), false);
});

test("maskSaudiId keeps first digit and last two", () => {
  assert.equal(maskSaudiId("1000000008"), "1*******08");
  assert.equal(maskSaudiId("1000000009"), null);
});

test("getSaudiBank resolves from IBAN or code, null otherwise", () => {
  assert.equal(getSaudiBank("SA0380000000608010167519").name, "Al Rajhi Bank");
  assert.equal(getSaudiBank("SA03 8000 0000 6080 1016 7519").code, "80");
  assert.equal(getSaudiBank("20").nameAr, "بنك الرياض");
  assert.equal(getSaudiBank("99"), null);
  assert.equal(getSaudiBank("SA0380000000608010167518"), null); // bad checksum
  assert.equal(getSaudiBank(80), null);
});

const good = zatcaQrPayload({
  sellerName: "متجر تجريبي", vatNumber: "300000000000003",
  timestamp: "2026-12-17T10:30:00Z", total: 115, vatTotal: 15,
});

test("validateZatcaQrPayload accepts a payload we built", () => {
  const r = validateZatcaQrPayload(good);
  assert.equal(r.valid, true);
  assert.deepEqual(r.errors, []);
  assert.equal(r.fields.sellerName, "متجر تجريبي");
});

test("validateZatcaQrPayload compares expected fields", () => {
  assert.equal(validateZatcaQrPayload(good, { total: 115, vatTotal: "15.00" }).valid, true);
  const r = validateZatcaQrPayload(good, { total: 100 });
  assert.equal(r.valid, false);
  assert.match(r.errors[0], /total does not match/);
});

test("validateZatcaQrPayload reports problems instead of throwing", () => {
  assert.equal(validateZatcaQrPayload("not base64!").valid, false);
  assert.equal(validateZatcaQrPayload("AAAA").valid, false);
  // hand-built TLV with VAT > total, bad VAT number and bad timestamp
  const tlv = (t, v) => [t, Buffer.byteLength(v), ...Buffer.from(v)];
  const bad = Buffer.from([
    ...tlv(1, "x"), ...tlv(2, "123"), ...tlv(3, "yesterday"),
    ...tlv(4, "10.00"), ...tlv(5, "20.00"),
  ]).toString("base64");
  const r = validateZatcaQrPayload(bad);
  assert.equal(r.valid, false);
  assert.equal(r.errors.length, 3);
});

test("CLI: id classifies, qr verify exits 1 on invalid, iban shows bank", () => {
  assert.match(run("id", "2000000006"), /iqama/);
  assert.match(run("iban", "SA0380000000608010167519"), /Al Rajhi Bank/);
  assert.match(run("qr", "verify", good), /"valid": true/);
  assert.throws(() => run("qr", "verify", "AAAA"), (e) => e.status === 1);
});

test("every runtime export is declared in index.d.ts and the default export", () => {
  const dts = readFileSync(new URL("../src/index.d.ts", import.meta.url), "utf8");
  for (const name of Object.keys(mizan)) {
    assert.match(dts, new RegExp(`export declare function ${name}\\b`), `${name} missing in d.ts`);
    assert.match(dts, new RegExp(`${name}: typeof ${name}`), `${name} missing from default type`);
  }
});
