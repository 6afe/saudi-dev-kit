#!/usr/bin/env node
/**
 * saudi-dev-kit CLI
 *
 *   saudi-dev-kit phone 0551234567 [--local]
 *   saudi-dev-kit iban SA0380000000608010167519
 *   saudi-dev-kit id 1000000008
 *   saudi-dev-kit vat 100 [--remove]
 *   saudi-dev-kit qr --seller "متجر تجريبي" --vat-number 300000000000003 \
 *       --timestamp 2026-12-17T10:30:00Z --total 115 --vat-total 15
 *   saudi-dev-kit qr decode <base64>
 */
import {
  normalizeSaudiPhone,
  formatSaudiPhone,
  isValidSaudiIban,
  formatIban,
  parseSaudiIban,
  isValidSaudiNationalId,
  isValidIqama,
  splitVat,
  removeVat,
  zatcaQrPayload,
  decodeZatcaQrPayload,
} from "../src/index.js";

const [command, ...args] = process.argv.slice(2);
if (command === "--version" || command === "-v") {
  console.log("1.1.0");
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
    if (!positional[0]) fail("Usage: saudi-dev-kit phone <number> [--local]");
    const normalized = normalizeSaudiPhone(positional[0]);
    if (!normalized) fail("Invalid Saudi mobile number");
    console.log(formatSaudiPhone(positional[0], {
      format: flags.local ? "local" : "international",
    }));
    break;
  }
  case "iban": {
    if (!positional[0]) fail("Usage: saudi-dev-kit iban <iban>");
    if (!isValidSaudiIban(positional[0])) fail("Invalid Saudi IBAN");
    const parts = parseSaudiIban(positional[0]);
    console.log(formatIban(positional[0]));
    console.log(`bank code: ${parts.bankCode}, account: ${parts.accountNumber}`);
    break;
  }
  case "id": {
    if (!positional[0]) fail("Usage: saudi-dev-kit id <10-digit number>");
    if (isValidSaudiNationalId(positional[0])) {
      console.log("Valid national ID format/checksum (does not prove it exists)");
    } else if (isValidIqama(positional[0])) {
      console.log("Valid iqama format/checksum (does not prove it exists)");
    } else {
      fail("Invalid national ID / iqama format or checksum");
    }
    break;
  }
  case "vat": {
    const amount = Number(positional[0]);
    if (!positional[0] || Number.isNaN(amount)) {
      fail("Usage: saudi-dev-kit vat <amount> [--remove]");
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
    if (positional[0] === "decode") {
      if (!positional[1]) fail("Usage: saudi-dev-kit qr decode <base64>");
      console.log(JSON.stringify(decodeZatcaQrPayload(positional[1]), null, 2));
      break;
    }
    const { seller, "vat-number": vatNumber, timestamp, total, "vat-total": vatTotal } = flags;
    if (!seller || !vatNumber || !total || !vatTotal) {
      fail('Usage: saudi-dev-kit qr --seller "name" --vat-number 3...3 --total 115 --vat-total 15 [--timestamp ISO]');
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
  default:
    console.log(`saudi-dev-kit — Saudi developer utilities

Usage:
  saudi-dev-kit phone <number> [--local]   Normalize/format a Saudi mobile
  saudi-dev-kit iban <iban>                Validate and parse a Saudi IBAN
  saudi-dev-kit id <number>                Check national ID / iqama checksum
  saudi-dev-kit vat <amount> [--remove]    VAT math at 15%
  saudi-dev-kit qr --seller <name> --vat-number <15 digits>
                   --total <n> --vat-total <n> [--timestamp <ISO>]
                                           ZATCA Phase 1 QR payload (Base64 TLV)
  saudi-dev-kit qr decode <base64>         Decode a ZATCA QR payload`);
    process.exit(command && command !== "--help" && command !== "-h" && command !== "help" ? 1 : 0);
}
