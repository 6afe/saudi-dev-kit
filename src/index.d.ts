/**
 * saudi-dev-kit — validation/formatting utilities for Saudi developers.
 * All validators check format and checksum only; a passing result does
 * not prove that an identifier exists or belongs to anyone.
 */

export declare function normalizeSaudiPhone(text: string): string | null;
export declare function isValidSaudiPhone(text: string): boolean;
export interface PhoneFormatOptions {
  format?: "international" | "local" | "e164";
}
export declare function formatSaudiPhone(
  text: string,
  options?: PhoneFormatOptions,
): string | null;

export declare function isValidSaudiIban(text: string): boolean;
export declare function formatIban(text: string): string | null;
export interface SaudiIbanParts {
  country: string;
  checkDigits: string;
  bankCode: string;
  accountNumber: string;
  iban: string;
}
export declare function parseSaudiIban(text: string): SaudiIbanParts | null;

export declare function isValidSaudiNationalId(text: string): boolean;
export declare function isValidIqama(text: string): boolean;

export declare function normalizeSaudiLandline(text: string): string | null;
export declare function isValidSaudiLandline(text: string): boolean;
export declare function isValidSaudiPostalCode(text: string): boolean;
export declare function isValidSaudiVatNumber(text: string): boolean;
export declare function maskSaudiPhone(text: string): string | null;
export declare function maskIban(text: string): string | null;

export declare function vatAmount(amount: number, rate?: number): number;
export declare function addVat(amount: number, rate?: number): number;
export declare function removeVat(total: number, rate?: number): number;
export interface VatSplit {
  net: number;
  vat: number;
  total: number;
}
export declare function splitVat(amount: number, rate?: number): VatSplit;

export interface ZatcaQrFields {
  sellerName: string;
  /** 15-digit VAT registration number. */
  vatNumber: string;
  /** Date or ISO 8601 string; encoded in UTC. */
  timestamp: Date | string;
  /** Invoice total including VAT. */
  total: number | string;
  /** VAT total. */
  vatTotal: number | string;
}
export declare function zatcaQrPayload(fields: ZatcaQrFields): string;

export interface DecodedZatcaQr {
  sellerName: string;
  vatNumber: string;
  timestamp: string;
  /** Decimal string as encoded, e.g. "115.00". */
  total: string;
  /** Decimal string as encoded, e.g. "15.00". */
  vatTotal: string;
  extraTags?: { tag: number; value: string }[];
}
export declare function decodeZatcaQrPayload(base64: string): DecodedZatcaQr;

declare const saudiDevKit: {
  normalizeSaudiPhone: typeof normalizeSaudiPhone;
  isValidSaudiPhone: typeof isValidSaudiPhone;
  formatSaudiPhone: typeof formatSaudiPhone;
  isValidSaudiIban: typeof isValidSaudiIban;
  formatIban: typeof formatIban;
  parseSaudiIban: typeof parseSaudiIban;
  isValidSaudiNationalId: typeof isValidSaudiNationalId;
  isValidIqama: typeof isValidIqama;
  vatAmount: typeof vatAmount;
  addVat: typeof addVat;
  removeVat: typeof removeVat;
  splitVat: typeof splitVat;
  zatcaQrPayload: typeof zatcaQrPayload;
  decodeZatcaQrPayload: typeof decodeZatcaQrPayload;
  normalizeSaudiLandline: typeof normalizeSaudiLandline;
  isValidSaudiLandline: typeof isValidSaudiLandline;
  isValidSaudiPostalCode: typeof isValidSaudiPostalCode;
  isValidSaudiVatNumber: typeof isValidSaudiVatNumber;
  maskSaudiPhone: typeof maskSaudiPhone;
  maskIban: typeof maskIban;
};
export default saudiDevKit;
