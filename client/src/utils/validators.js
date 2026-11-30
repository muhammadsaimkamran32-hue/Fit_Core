export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const passwordChecks = (v = '') => ({ length: v.length >= 8, upper: /[A-Z]/.test(v), lower: /[a-z]/.test(v), number: /\d/.test(v) });
export const passwordScore = (v) => Object.values(passwordChecks(v)).filter(Boolean).length;
export const passwordIssue = (v) => (!v ? 'Password is required' : passwordScore(v) < 4 ? 'Use 8+ characters with upper case, lower case and a number' : '');
export const usernameIssue = (v) =>
  !v ? 'Username is required' : v.length < 3 || v.length > 20 ? 'Username must be 3 to 20 characters' : !/^[a-z0-9_.]+$/.test(v) ? 'Use lowercase letters, numbers, dot or underscore' : '';