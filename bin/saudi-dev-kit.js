#!/usr/bin/env node
/**
 * mizan CLI
 *
 *   mizan phone 0551234567 [--local]
 *   mizan iban SA0380000000608010167519
 *   mizan id 1000000008
 *   mizan vat 100 [--remove]
 *   mizan qr --seller "متجر تجريبي" --vat-number 300000000000003 \
 *       --timestamp 2026-12-17T10:30:00Z --total 115 --vat-total 15
 *   mizan qr decode <base64>
 *   mizan qr verify <base64>
 */
import { readFileSync } from "node:fs";
import {
  classifySaudiId,
  getSaudiBank,
  validateZatcaQrPayload,
  normalizeSaudiPhone,
  formatSaudiPhone,
  isValidSaudiIban,
  formatIban,
  parseSaudiIban,
  splitVat,
  removeVat,
  zatcaQrPayload,
  decodeZatcaQrPayload,
  parseSaudiCrNumber,
  parseSaudiShortAddress,
} from "../src/index.js";

const [command, ...args] = process.argv.slice(2);
if (command === "--version" || command === "-v") {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  console.log(pkg.version);
  process.exit(0);
}
const flags = {};
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith("--")) {
    const name = args[i].slice(2);
    flags[name] = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : true;
  } else {
    positional.push(args[i]);
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

switch (command) {
  case "phone": {
    if (!positional[0]) fail("Usage: mizan phone <number> [--local]");
    const normalized = normalizeSaudiPhone(positional[0]);
    if (!normalized) fail("Invalid Saudi mobile number");
    console.log(formatSaudiPhone(positional[0], {
      format: flags.local ? "local" : "international",
    }));
    break;
  }
  case "iban": {
    if (!positional[0]) fail("Usage: mizan iban <iban>");
    if (!isValidSaudiIban(positional[0])) fail("Invalid Saudi IBAN");
    const parts = parseSaudiIban(positional[0]);
    console.log(formatIban(positional[0]));
    const bank = getSaudiBank(positional[0]);
    console.log(`bank code: ${parts.bankCode}${bank ? ` (${bank.name})` : ""}, account: ${parts.accountNumber}`);
    break;
  }
  case "id": {
    if (!positional[0]) fail("Usage: mizan id <10-digit number>");
    const cls = classifySaudiId(positional[0]);
    if (!cls) fail("Invalid national ID / iqama format or checksum");
    console.log(`Valid ${cls.type === "iqama" ? "iqama" : "national ID"} format/checksum (does not prove it exists)`);
    break;
  }
  case "vat": {
    const amount = Number(positional[0]);
    if (!positional[0] || Number.isNaN(amount)) {
      fail("Usage: mizan vat <amount> [--remove]");
    }
    if (flags.remove) {
      console.log(`net: ${removeVat(amount).toFixed(2)} (from total ${amount.toFixed(2)})`);
    } else {
      const { net, vat, total } = splitVat(amount);
      console.log(`net: ${net.toFixed(2)}, VAT 15%: ${vat.toFixed(2)}, total: ${total.toFixed(2)}`);
    }
    break;
  }
  case "qr": {
    if (positional[0] === "verify") {
      if (!positional[1]) fail("Usage: mizan qr verify <base64>");
      const result = validateZatcaQrPayload(positional[1]);
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.valid ? 0 : 1);
    }
    if (positional[0] === "decode") {
      if (!positional[1]) fail("Usage: mizan qr decode <base64>");
      console.log(JSON.stringify(decodeZatcaQrPayload(positional[1]), null, 2));
      break;
    }
    const { seller, "vat-number": vatNumber, timestamp, total, "vat-total": vatTotal } = flags;
    if (!seller || !vatNumber || !total || !vatTotal) {
      fail('Usage: mizan qr --seller "name" --vat-number 3...3 --total 115 --vat-total 15 [--timestamp ISO]');
    }
    console.log(zatcaQrPayload({
      sellerName: seller,
      vatNumber,
      timestamp: timestamp ?? new Date(),
      total: Number(total),
      vatTotal: Number(vatTotal),
    }));
    break;
  }
  case "cr": {
    if (!positional[0]) fail("Usage: mizan cr <10-digit number>");
    const cr = parseSaudiCrNumber(positional[0]);
    if (!cr) fail("Invalid CR / unified number format (10 digits expected)");
    console.log(`${cr.number} — ${cr.kind} format (format only; verify with the Ministry of Commerce)`);
    break;
  }
  case "address": {
    if (!positional[0]) fail("Usage: mizan address <RAGI2929>");
    const addr = parseSaudiShortAddress(positional[0]);
    if (!addr) fail("Invalid National Address short code (4 letters + 4 digits expected)");
    console.log(`${addr.code} — building ${addr.buildingNumber}, letters ${addr.letters} (format only; SPL resolves the full address)`);
    break;
  }
  default:
    console.log(`mizan — Saudi developer utilities

Usage:
  mizan phone <number> [--local]   Normalize/format a Saudi mobile
  mizan iban <iban>                Validate and parse a Saudi IBAN
  mizan id <number>                Check national ID / iqama checksum
  mizan vat <amount> [--remove]    VAT math at 15%
  mizan qr --seller <name> --vat-number <15 digits>
                   --total <n> --vat-total <n> [--timestamp <ISO>]
                                           ZATCA Phase 1 QR payload (Base64 TLV)
  mizan qr decode <base64>         Decode a ZATCA QR payload
  mizan qr verify <base64>         Check a Phase 1 payload's structure (exit 1 if invalid)
  mizan cr <number>                Check CR / unified number format
  mizan address <RAGI2929>         Check National Address short code

Formerly saudi-dev-kit; the old command name still works as an alias.`);
    process.exit(command && command !== "--help" && command !== "-h" && command !== "help" ? 1 : 0);
}
