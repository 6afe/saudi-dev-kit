import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  isValidSaudiCrNumber, isValidSaudiUnifiedNumber, parseSaudiCrNumber,
  normalizeSaudiShortAddress, isValidSaudiShortAddress,
  parseSaudiShortAddress, vatInvoiceTotals, formatSar, zatcaQrPayload,
  decodeZatcaQrPayload,
} from "../src/index.js";

test("CR number: unified (700…) vs legacy formats", () => {
  assert.equal(isValidSaudiCrNumber("7001234567"), true);
  assert.equal(isValidSaudiCrNumber("1010123456"), true); // legacy Riyadh-style
  assert.equal(isValidSaudiCrNumber("٧٠٠١٢٣٤٥٦٧"), true); // Arabic digits
  assert.equal(isValidSaudiCrNumber("700 123 4567"), true);
  assert.equal(isValidSaudiCrNumber("0123456789"), false);
  assert.equal(isValidSaudiCrNumber("700123456"), false);
  assert.equal(isValidSaudiCrNumber("70012345678"), false);
  assert.equal(isValidSaudiCrNumber(7001234567), false);
  assert.equal(isValidSaudiUnifiedNumber("7001234567"), true);
  assert.equal(isValidSaudiUnifiedNumber("1010123456"), false);
  assert.deepEqual(parseSaudiCrNumber("7001234567"),
    { number: "7001234567", kind: "unified", isUnified: true });
  assert.deepEqual(parseSaudiCrNumber("4030-123456"),
    { number: "4030123456", kind: "legacy", isUnified: false });
  assert.equal(parseSaudiCrNumber("nope"), null);
});

test("National Address short code", () => {
  assert.equal(normalizeSaudiShortAddress("ragi2929"), "RAGI2929");
  assert.equal(normalizeSaudiShortAddress("RAGI 2929"), "RAGI2929");
  assert.equal(normalizeSaudiShortAddress("RAGI-2929"), "RAGI2929");
  assert.equal(normalizeSaudiShortAddress("RAGI٢٩٢٩"), "RAGI2929");
  assert.equal(isValidSaudiShortAddress("ABCD1234"), true);
  assert.equal(isValidSaudiShortAddress("ABC12345"), false);
  assert.equal(isValidSaudiShortAddress("ABCDE123"), false);
  assert.equal(isValidSaudiShortAddress("2929RAGI"), false);
  assert.equal(isValidSaudiShortAddress(null), false);
  assert.deepEqual(parseSaudiShortAddress("ragi 2929"), {
    code: "RAGI2929", letters: "RAGI", buildingNumber: "2929",
    regionCode: "R", branchCode: "A", divisionCode: "G", uniqueCode: "I",
  });
  assert.equal(parseSaudiShortAddress("x"), null);
});

test("vatInvoiceTotals sums lines exactly", () => {
  const t = vatInvoiceTotals([
    { quantity: 2, unitPrice: 50 },
    { unitPrice: 100, discountRate: 0.1 },
    { quantity: 3, unitPrice: 9.99 },
  ]);
  assert.equal(t.lines.length, 3);
  assert.equal(t.subtotal, 229.97);
  assert.equal(t.discountTotal, 10);
  assert.equal(t.netTotal, 219.97);
  assert.equal(t.vatTotal, 33);
  assert.equal(t.total, 252.97);
  assert.equal(Math.round((t.netTotal + t.vatTotal) * 100), Math.round(t.total * 100));
  assert.equal(Math.round((t.subtotal - t.discountTotal) * 100),
    Math.round(t.netTotal * 100));
});

test("vatInvoiceTotals with VAT-inclusive prices and amount discount", () => {
  const t = vatInvoiceTotals([{ unitPrice: 115 }, { unitPrice: 230, discount: 20 }],
    { pricesIncludeVat: true });
  assert.equal(t.lines[0].net, 100);
  assert.equal(t.lines[0].total, 115);
  assert.equal(t.lines[1].net, 180);
  assert.equal(t.netTotal, 280);
  assert.equal(t.vatTotal, 42);
  assert.equal(t.total, 322);
  assert.deepEqual(vatInvoiceTotals([]).total, 0);
});

test("vatInvoiceTotals feeds a ZATCA QR payload", () => {
  const t = vatInvoiceTotals([{ quantity: 2, unitPrice: 50 }]);
  const payload = zatcaQrPayload({
    sellerName: "متجر تجريبي", vatNumber: "300000000000003",
    timestamp: "2026-12-17T10:30:00Z", total: t.total, vatTotal: t.vatTotal,
  });
  const decoded = decodeZatcaQrPayload(payload);
  assert.equal(decoded.total, "115.00");
  assert.equal(decoded.vatTotal, "15.00");
});

test("vatInvoiceTotals validates input", () => {
  assert.throws(() => vatInvoiceTotals("x"), TypeError);
  assert.throws(() => vatInvoiceTotals([{ quantity: 0, unitPrice: 1 }]), TypeError);
  assert.throws(() => vatInvoiceTotals([{ unitPrice: "1" }]), TypeError);
  assert.throws(
    () => vatInvoiceTotals([{ unitPrice: 1, discount: 1, discountRate: 0.1 }]),
    TypeError);
  assert.throws(() => vatInvoiceTotals([{ unitPrice: 1, discountRate: 2 }]), TypeError);
  assert.throws(() => vatInvoiceTotals([{ unitPrice: 1, discount: -1 }]), TypeError);
});

test("formatSar in Arabic and English locales", () => {
  assert.match(formatSar(1234.5, { locale: "en-SA" }), /SAR\s?1,234\.50/);
  assert.match(formatSar(1234.5), /ر\.س/);
  assert.match(formatSar(100, { locale: "en-SA", minimumFractionDigits: 0 }),
    /SAR\s?100/);
  assert.throws(() => formatSar("100"), TypeError);
});

test("CLI cr and address commands", () => {
  const bin = fileURLToPath(new URL("../bin/saudi-dev-kit.js", import.meta.url));
  const cr = execFileSync(process.execPath, [bin, "cr", "7001234567"],
    { encoding: "utf8" });
  assert.match(cr, /7001234567 — unified format/);
  const addr = execFileSync(process.execPath, [bin, "address", "ragi2929"],
    { encoding: "utf8" });
  assert.match(addr, /RAGI2929 — building 2929/);
});
