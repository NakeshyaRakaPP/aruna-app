// Keadaan sesi recovery (link "Forgot password").
//
// Sesi Supabase biasa TIDAK cukup untuk membuka form reset:
// user yang sudah login normal tidak boleh mengganti password
// tanpa password lama hanya dengan membuka /reset-password.
// Form hanya terbuka kalau sesi ini benar-benar datang dari link
// recovery, ditandai marker di modul ini:
//
// - marker dipasang saat token/code recovery berhasil ditukar
//   (root layout) atau event PASSWORD_RECOVERY diterima,
// - marker dibersihkan saat meninggalkan route reset, login
//   normal berhasil, SIGNED_OUT, atau reset selesai,
// - link kedaluwarsa/invalid TIDAK memasang marker; pesannya
//   disimpan supaya layar reset bisa menjelaskannya.
//
// Di web marker disimpan di sessionStorage supaya refresh di
// /reset-password (sesudah token dibersihkan dari URL) tidak
// mengunci form; tab ditutup = marker hilang. Di native marker
// hanya di memori: deep link memasangnya sebelum navigasi.

export type RecoveryState = {
  status: 'none' | 'pending' | 'recovering' | 'invalid';
  userId: string | null;
  error: string | null;
};

export const RECOVERY_NONE: RecoveryState = {
  status: 'none',
  userId: null,
  error: null,
};

export type RecoveryEvent =
  | { type: 'RECOVERY_URL_SEEN' }
  | { type: 'RECOVERY_OK'; userId?: string | null }
  | { type: 'RECOVERY_INVALID'; error: string }
  | { type: 'PASSWORD_RECOVERY'; userId?: string | null }
  // SIGNED_IN biasa (login normal). Saat form reset sedang terbuka
  // event ini juga bisa datang dari penukaran token recovery,
  // jadi pemanggil yang menentukan ini login normal atau bukan.
  | { type: 'SIGNED_IN_NORMAL' }
  | { type: 'SIGNED_OUT' }
  | { type: 'LEFT_RESET_ROUTE' }
  | { type: 'LOGIN_SUCCESS' }
  | { type: 'RESET_DONE' };

export function recoveryReducer(
  state: RecoveryState,
  event: RecoveryEvent
): RecoveryState {
  switch (event.type) {
    case 'RECOVERY_URL_SEEN':
      return { status: 'pending', userId: null, error: null };
    case 'RECOVERY_OK':
    case 'PASSWORD_RECOVERY':
      return {
        status: 'recovering',
        userId: event.userId ?? state.userId,
        error: null,
      };
    case 'RECOVERY_INVALID':
      return { status: 'invalid', userId: null, error: event.error };
    case 'SIGNED_IN_NORMAL':
    case 'SIGNED_OUT':
    case 'LEFT_RESET_ROUTE':
    case 'LOGIN_SUCCESS':
    case 'RESET_DONE':
      return RECOVERY_NONE;
    default:
      return state;
  }
}

export type ParsedAuthUrl =
  | { kind: 'none' }
  | { kind: 'error'; isRecovery: boolean; message: string }
  | {
      kind: 'tokens';
      isRecovery: boolean;
      accessToken: string;
      refreshToken: string;
    }
  | { kind: 'code'; isRecovery: boolean; code: string }
  // Route reset dibuka tanpa token (mis. link lama yang tokennya
  // sudah terpakai/dibersihkan): bukan recovery, jangan tandai.
  | { kind: 'reset-route-no-token' };

// Parameter auth Supabase bisa di hash (#access_token=...&
// type=recovery) atau query (?code=..., ?error=...). Keduanya
// dibaca; hash menang kalau sama-sama ada.
export function parseAuthUrl(url: string): ParsedAuthUrl {
  if (!url) return { kind: 'none' };
  const hash = url.includes('#') ? url.split('#').slice(1).join('#') : '';
  const query = url.includes('?')
    ? url.split('?')[1].split('#')[0]
    : '';
  const params = new URLSearchParams(query);
  new URLSearchParams(hash).forEach((value, key) => params.set(key, value));

  const path = url.split(/[?#]/)[0];
  const type = params.get('type');
  const isRecovery = type === 'recovery' || path.includes('reset-password');

  const error = params.get('error');
  const errorCode = params.get('error_code');
  const errorDescription = params.get('error_description');
  if (error || errorCode) {
    // URLSearchParams sudah men-decode '+' jadi spasi dan '%2B'
    // jadi '+' literal; replace '+' lagi di sini akan menghapus
    // plus literal dari pesan error.
    const message =
      errorDescription ??
      (errorCode === 'otp_expired' || /expired/i.test(error ?? '')
        ? 'This reset link has expired or was already used.'
        : 'This link is invalid or has expired.');
    return { kind: 'error', isRecovery, message };
  }

  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) {
    return { kind: 'tokens', isRecovery, accessToken, refreshToken };
  }
  const code = params.get('code');
  if (code) return { kind: 'code', isRecovery, code };

  if (path.includes('reset-password')) return { kind: 'reset-route-no-token' };
  return { kind: 'none' };
}

// ------------------------------------------------------------
// Store marker (satu-satunya sumber kebenaran status recovery)
// ------------------------------------------------------------

const STORAGE_KEY = 'aruna-recovery';

function readStored(): RecoveryState {
  try {
    if (typeof sessionStorage === 'undefined') return RECOVERY_NONE;
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return RECOVERY_NONE;
    const parsed = JSON.parse(raw) as RecoveryState;
    // Hanya status recovering yang dipulihkan; pending/invalid
    // dari tab yang sama tidak boleh mengunci/membuka apa pun.
    if (parsed.status !== 'recovering') return RECOVERY_NONE;
    return { status: 'recovering', userId: parsed.userId ?? null, error: null };
  } catch {
    return RECOVERY_NONE;
  }
}

let state: RecoveryState = readStored();
const listeners = new Set<(next: RecoveryState) => void>();

export function getRecoveryState(): RecoveryState {
  return state;
}

export function isRecovering(): boolean {
  return state.status === 'recovering';
}

export function subscribeRecovery(
  listener: (next: RecoveryState) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dispatchRecovery(event: RecoveryEvent): RecoveryState {
  state = recoveryReducer(state, event);
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (state.status === 'recovering') {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    }
  } catch {
    // sessionStorage tidak tersedia: marker memori tetap jalan.
  }
  listeners.forEach((listener) => listener(state));
  return state;
}

export function clearRecovery(): void {
  if (state.status !== 'none') dispatchRecovery({ type: 'SIGNED_OUT' });
}
