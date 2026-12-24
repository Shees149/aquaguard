// Returns a message describing the first problem, or '' if the password is fine.
export function passwordProblem(password, confirm) {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) return 'Use both upper and lower case letters.';
  if (!/\d/.test(password)) return 'Include at least one number.';
  if (password !== confirm) return 'Passwords do not match.';
  return '';
}
