import API from '@/services/api';
import {
  getItem,
  removeItem,
  setItem,
  setObject,
  StorageKeys,
} from '@/services/storage';

export interface AuthUser {
  id?: string;
  name?: string;
  email: string;
  role?: string;
  [key: string]: unknown;
}

interface LoginResponse {
  token: string;
  user: AuthUser;
}

/** Returned instead of a session when the account has 2FA enabled (no token yet). */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  challengeToken: string;
}

/** Persist the session only when the server actually issued a token. */
async function saveSession(data: Partial<LoginResponse> | undefined): Promise<LoginResponse> {
  if (!data?.token || typeof data.token !== 'string') {
    throw new Error('Login failed: no session token was returned');
  }
  await setItem(StorageKeys.token, data.token);
  await setObject(StorageKeys.user, data.user ?? {});
  return data as LoginResponse;
}

/**
 * POST /auth/login. Persists JWT + user in Secure Store on success.
 * With 2FA enabled the server returns a challenge instead; nothing is stored
 * until verifyTwoFactor succeeds. Reuses the existing backend — no new endpoints.
 */
export async function login(
  email: string,
  password: string
): Promise<LoginResponse | TwoFactorChallenge> {
  const { data } = await API.post('/auth/login', {
    email,
    password,
  });

  if (data?.twoFactorRequired && data?.challengeToken) {
    return { twoFactorRequired: true, challengeToken: String(data.challengeToken) };
  }
  return saveSession(data);
}

/** POST /auth/2fa/verify { challengeToken, code | recoveryCode } — same payload as the website. */
export async function verifyTwoFactor(
  challengeToken: string,
  value: string,
  useRecovery: boolean
): Promise<LoginResponse> {
  const { data } = await API.post('/auth/2fa/verify', {
    challengeToken,
    ...(useRecovery ? { recoveryCode: value.trim() } : { code: value.trim() }),
  });
  return saveSession(data);
}

export async function logout(): Promise<void> {
  await removeItem(StorageKeys.token);
  await removeItem(StorageKeys.user);
}

export async function getToken(): Promise<string | null> {
  return getItem(StorageKeys.token);
}

/** Remember Me: store / restore / clear the login email + password. */
export async function saveRememberedPassword(
  email: string,
  password: string
): Promise<void> {
  await setItem(StorageKeys.rememberEmail, email);
  await setItem(StorageKeys.rememberPassword, password);
}

export async function getRememberedEmail(): Promise<string | null> {
  return getItem(StorageKeys.rememberEmail);
}

export async function getRememberedPassword(): Promise<string | null> {
  return getItem(StorageKeys.rememberPassword);
}

export async function clearRememberedPassword(): Promise<void> {
  await removeItem(StorageKeys.rememberEmail);
  await removeItem(StorageKeys.rememberPassword);
}
