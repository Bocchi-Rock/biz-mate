export const PASSWORD_REQUIREMENT =
  "Use at least 8 characters, including an uppercase letter, a lowercase letter, and a number.";

export function isStrongPassword(password: string): boolean {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password)
  );
}
