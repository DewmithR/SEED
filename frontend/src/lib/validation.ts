// Sri Lankan NIC validation:
//  - old format: 9 digits + 'V' or 'X' (e.g. 912451823V)
//  - new format: 12 digits (e.g. 199124501823)
export function isValidSriLankanNic(nic: string): boolean {
  const v = nic.trim().toUpperCase();
  return /^\d{9}[VX]$/.test(v) || /^\d{12}$/.test(v);
}

// Sri Lankan phone: +94 7X XXX XXXX (mobile) — loose check; backend should re-verify.
export function normalizeLkPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('0')) return '+94' + digits.slice(1);
  if (digits.startsWith('94')) return '+' + digits;
  return digits;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// Firebase password rule (min 6); we require 8 to match the original UI copy.
export const MIN_PASSWORD_LENGTH = 8;

// Area conversion to PERCHES (Sri Lanka land unit). Keep original value+unit too.
export function toPerches(value: number, unit: string): number {
  switch (unit) {
    case 'perches':
      return value;
    case 'roods':
      return value * 40; // 1 rood = 40 perches
    case 'acres':
      return value * 160; // 1 acre = 160 perches (4 roods)
    case 'hectares':
      return value * 395.368; // 1 ha ~= 2.471 acres
    case 'sqft':
      return value / 1089; // 1 perch ~= 1089 sq ft (27'2" x 27'2")
    default:
      return value;
  }
}
