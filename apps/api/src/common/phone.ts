/** Converts a Bangladesh mobile number to the +8801XXXXXXXXX form. */
export function normalizePhone(phone: string): string {
  const value = phone.trim();
  return value.startsWith('+880') ? value : `+88${value}`;
}

export const BD_MOBILE_PATTERN = /^(?:\+8801[3-9]\d{8}|01[3-9]\d{8})$/;
