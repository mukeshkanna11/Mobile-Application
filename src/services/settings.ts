import API from './api';

/* =========================================================
   WORKSPACE SETTINGS — same endpoints and payloads as the website
   (Frontend/src/pages/SettingsPage.jsx). /admin/* is admin-only on the
   backend (403 for everyone else); /user/me/security is per user.
   2FA uses the website's exact flow: setup(password) → enable(code) → recovery codes;
   disable(password + code | recoveryCode).
========================================================= */

export interface NotificationSettings {
  email: boolean;
  push: boolean;
  securityAlerts: boolean;
}

export interface IntegrationSettings {
  apiAccess: boolean;
  thirdPartyApps: boolean;
  apiKey?: { prefix: string } | null;
  providers?: { id: string; name: string; reason?: string }[];
  /** Only present right after generating — shown once. */
  key?: string;
}

export interface AiSettings {
  claude: boolean;
  suggestions: boolean;
  configured?: boolean;
}

export interface SecurityPolicy {
  passwordReminder: boolean;
}

export interface MySecurity {
  twoFactor?: { enabled?: boolean; recoveryCodesRemaining?: number };
  password?: { ageDays?: number; reminderEnabled?: boolean; maxAgeDays?: number; reminderDue?: boolean };
}

export interface RestorePoint {
  id: string;
  createdAt: string;
  trigger?: string;
  status: string;
  totalDocs?: number;
  error?: string;
}

export interface BackupSettings {
  autoBackup: boolean;
  autoBackupAvailable?: boolean;
  autoBackupReason?: string;
  restorePoints: boolean;
  retention?: number;
  scheduler?: { lastRunAt?: string; lastError?: string };
  points?: RestorePoint[];
}

export interface RestoreValidation {
  valid: boolean;
  problems?: string[];
  totalDocs?: number;
  createdAt?: string;
}

type Res<T> = { data: T; message?: string };
const unwrap = <T>(body: { data?: T; message?: string }): Res<T> => ({ data: body?.data as T, message: body?.message });

export const getNotificationSettings = async () =>
  unwrap<NotificationSettings>((await API.get('/admin/settings/notifications')).data).data;
export const updateNotificationSettings = async (patch: Partial<NotificationSettings>) =>
  unwrap<NotificationSettings>((await API.put('/admin/settings/notifications', patch)).data).data;

export const getIntegrationSettings = async () =>
  unwrap<IntegrationSettings>((await API.get('/admin/settings/integrations')).data).data;
export const updateIntegrationSettings = async (patch: Partial<Pick<IntegrationSettings, 'apiAccess' | 'thirdPartyApps'>>) =>
  unwrap<IntegrationSettings>((await API.put('/admin/settings/integrations', patch)).data).data;
export const generateApiKey = async () =>
  unwrap<IntegrationSettings>((await API.post('/admin/settings/integrations/api-key')).data).data;
export const revokeApiKey = async () =>
  unwrap<IntegrationSettings>((await API.delete('/admin/settings/integrations/api-key')).data).data;

export const getAiSettings = async () => unwrap<AiSettings>((await API.get('/admin/settings/ai')).data).data;
export const updateAiSettings = async (patch: Partial<Pick<AiSettings, 'claude' | 'suggestions'>>) =>
  unwrap<AiSettings>((await API.put('/admin/settings/ai', patch)).data).data;

export const getSecurityPolicy = async () =>
  unwrap<SecurityPolicy>((await API.get('/admin/settings/security')).data).data;
export const updateSecurityPolicy = async (patch: Partial<SecurityPolicy>) =>
  unwrap<SecurityPolicy>((await API.put('/admin/settings/security', patch)).data).data;
export const getMySecurity = async () => unwrap<MySecurity>((await API.get('/user/me/security')).data).data;

export const getBackupSettings = async () => unwrap<BackupSettings>((await API.get('/admin/settings/backup')).data).data;
export const updateBackupSettings = async (patch: Partial<Pick<BackupSettings, 'autoBackup' | 'restorePoints'>>) =>
  unwrap<BackupSettings>((await API.put('/admin/settings/backup', patch)).data);
export const createRestorePoint = async () => unwrap<BackupSettings>((await API.post('/admin/backup/restore-points')).data);
export const validateRestorePoint = async (id: string) =>
  unwrap<RestoreValidation>((await API.post(`/admin/backup/restore-points/${id}/validate`)).data).data;
/** Backend requires the literal { confirm: "RESTORE" }. */
export const restoreFromPoint = async (id: string) =>
  unwrap<BackupSettings>((await API.post(`/admin/backup/restore-points/${id}/restore`, { confirm: 'RESTORE' })).data);

/** Step 1: password re-check → pending secret + QR data URL (2FA not active yet). */
export const startTwoFactorSetup = async (password: string) =>
  unwrap<{ secret: string; otpauthUrl: string; qrCode: string }>(
    (await API.post('/user/me/2fa/setup', { password })).data
  ).data;
/** Step 2: confirm a 6-digit code → 2FA on; response carries one-time recovery codes. */
export const enableTwoFactor = async (code: string) =>
  unwrap<MySecurity & { recoveryCodes?: string[] }>((await API.post('/user/me/2fa/enable', { code })).data).data;
/** Disable needs the password plus a 6-digit code or a recovery code (same rule as the website). */
export const disableTwoFactor = async (password: string, codeOrRecovery: string) => {
  const code = codeOrRecovery.trim();
  return unwrap<MySecurity>(
    (await API.post('/user/me/2fa/disable', { password, ...(/^\d{6}$/.test(code) ? { code } : { recoveryCode: code }) })).data
  ).data;
};

/** 403 from the admin-only routes → show "admins only" rather than an error. */
export const isForbidden = (error: unknown) =>
  (error as { response?: { status?: number } })?.response?.status === 403;
