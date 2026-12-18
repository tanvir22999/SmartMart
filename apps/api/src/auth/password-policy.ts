const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "passw0rd", "p@ssw0rd",
  "12345678", "123456789", "1234567890", "12345678910", "123123123",
  "11111111", "111111111", "00000000", "87654321", "987654321",
  "qwerty", "qwerty123", "qwertyuiop", "1q2w3e4r", "1qaz2wsx",
  "asdfghjk", "asdfghjkl", "zxcvbnm", "abc123", "abc12345",
  "letmein", "letmein123", "welcome", "welcome1", "welcome123",
  "admin", "admin123", "administrator", "root1234", "user1234",
  "iloveyou", "iloveyou1", "monkey", "dragon", "sunshine",
  "princess", "football", "baseball", "shadow", "master",
  "login", "changeme", "trustno1", "superman", "whatever",
  "secret", "secret123", "test1234", "default", "starwars",
  "bangladesh", "bangladesh123",
]);

/** Small local denylist plus trivial-pattern screening; never logs the input. */
export function isCommonPassword(password: string): boolean {
  const normalized = password.normalize('NFKC').trim().toLowerCase();
  if (!normalized) return true;
  const compact = normalized.replace(/[^a-z0-9]/g, '');
  if (COMMON_PASSWORDS.has(normalized) || COMMON_PASSWORDS.has(compact)) return true;
  if (/^(.)\1{7,}$/u.test(compact)) return true;
  if (/^(?:01234567|12345678|23456789|87654321|98765432)$/.test(compact)) return true;
  return false;
}
