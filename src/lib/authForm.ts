// Validasi + timeout form auth, murni tanpa React/RN supaya bisa
// diuji. Setiap submit auth WAJIB berakhir terlihat: sukses
// (navigasi), error inline, atau timeout — tidak pernah diam.

export type LoginErrors = { email?: string; password?: string };
export type RegisterErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Domain contoh/cadangan tidak bisa menerima e-mail sungguhan.
export const RESERVED_DOMAIN =
  /(^|\.)(example\.(com|org|net)|test|invalid|localhost)$/i;

export function validateEmail(email: string): string | undefined {
  const value = email.trim();
  if (!value) return 'E-mail is required';
  if (/\s/.test(value)) return 'E-mail cannot contain spaces';
  if (!EMAIL_RE.test(value)) return 'Enter a valid e-mail address';
  return undefined;
}

export function validatePassword(password: string): string | undefined {
  if (!password) return 'Password is required';
  if (!password.trim()) return 'Password cannot be only spaces';
  if (password.length < 6) return 'Password must be at least 6 characters';
  return undefined;
}

export function validateLogin(email: string, password: string): LoginErrors {
  const errors: LoginErrors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  const passwordError = validatePassword(password);
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function validateRegister(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): RegisterErrors {
  const errors: RegisterErrors = {};
  if (!input.name.trim()) errors.name = 'Username is required';
  else if (input.name.trim().length < 2)
    errors.name = 'Username must be at least 2 characters';
  const emailError = validateEmail(input.email);
  if (emailError) errors.email = emailError;
  const passwordError = validatePassword(input.password);
  if (passwordError) errors.password = passwordError;
  if (!input.confirmPassword)
    errors.confirmPassword = 'Confirm your password';
  else if (input.confirmPassword !== input.password)
    errors.confirmPassword = 'Passwords do not match';
  return errors;
}

export function validateForgotEmail(email: string): string | undefined {
  const value = email.trim();
  if (!value) return 'Fill in your e-mail first, then tap Forgot password';
  return validateEmail(value);
}

export function isReservedEmail(email: string): boolean {
  const domain = email.trim().split('@').pop() ?? '';
  return RESERVED_DOMAIN.test(domain);
}

// Pesan error auth yang ramah + spesifik untuk ditampilkan inline.
export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message))
    return 'E-mail or password is incorrect';
  if (/already registered|already exists/i.test(message))
    return 'This e-mail is already registered. Log in instead.';
  if (/email.*invalid|invalid.*email/i.test(message))
    return 'Enter a valid e-mail address';
  if (/rate limit|too many/i.test(message))
    return 'Too many attempts. Wait a moment, then try again.';
  if (/network|fetch|timeout/i.test(message))
    return 'Connection problem. Check your internet, then try again.';
  return message;
}

export class AuthTimeoutError extends Error {
  constructor() {
    super('The request took too long. Check your connection, then try again.');
    this.name = 'AuthTimeoutError';
  }
}

export function withAuthTimeout<T>(
  promise: PromiseLike<T>,
  ms = 15000
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new AuthTimeoutError()), ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
