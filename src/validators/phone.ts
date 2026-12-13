import { z } from "zod";

/**
 * One rule for Indian mobile numbers, shared by the browser and the server.
 * The user names a number; CivicLens does not verify it by OTP.
 */
export const PHONE_MESSAGE =
  "Enter a valid Indian mobile number: +91 followed by 10 digits starting with 6, 7, 8 or 9.";

export const INDIAN_MOBILE_PATTERN = /^\+91[6-9][0-9]{9}$/;

/** Removes spaces, dashes, dots and brackets, then normalises to +91XXXXXXXXXX. */
export function normalisePhone(raw: string): string | null {
  if (typeof raw !== "string") return null;

  const compact = raw.replace(/[\s\-().\u2013\u2014]/g, "");
  let digits: string;

  if (compact.startsWith("+91")) digits = compact.slice(3);
  else if (compact.startsWith("0091")) digits = compact.slice(4);
  else if (compact.startsWith("91") && compact.length === 12) digits = compact.slice(2);
  else if (compact.startsWith("0") && compact.length === 11) digits = compact.slice(1);
  else if (compact.startsWith("+")) return null;
  else digits = compact;

  if (!/^[0-9]{10}$/.test(digits)) return null;

  const candidate = `+91${digits}`;
  return INDIAN_MOBILE_PATTERN.test(candidate) ? candidate : null;
}

/** Full number as stored: +91 followed by ten digits. */
export const phoneSchema = z
  .string({ message: PHONE_MESSAGE })
  .trim()
  .max(24, PHONE_MESSAGE)
  .transform((value) => normalisePhone(value))
  .refine((value): value is string => value !== null, { message: PHONE_MESSAGE });

/** The ten digits the input shows after its fixed +91 prefix. */
export const phoneNationalSchema = z
  .string({ message: PHONE_MESSAGE })
  .trim()
  .transform((value) => value.replace(/[\s\-().]/g, ""))
  .refine((value) => /^[6-9][0-9]{9}$/.test(value), { message: PHONE_MESSAGE })
  .transform((value) => `+91${value}`);

/** Only the last four digits, for a gentle hint. Never used alone. */
export function phoneLastFour(phone: string | null): string | null {
  if (!phone || !INDIAN_MOBILE_PATTERN.test(phone)) return null;
  return phone.slice(-4);
}
