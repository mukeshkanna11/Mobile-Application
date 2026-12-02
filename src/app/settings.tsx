import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import Segmented from '@/components/ui/Segmented';
import { useAppTheme, type ThemePreference } from '@/hooks/use-app-theme';
import { apiError } from '@/services/profile';
import {
  createRestorePoint,
  disableTwoFactor,
  enableTwoFactor,
  generateApiKey,
  getAiSettings,
  getBackupSettings,
  getIntegrationSettings,
  getMySecurity,
  getNotificationSettings,
  getSecurityPolicy,
  isForbidden,
  restoreFromPoint,
  startTwoFactorSetup,
  revokeApiKey,
  updateAiSettings,
  updateBackupSettings,
  updateIntegrationSettings,
  updateNotificationSettings,
  updateSecurityPolicy,
  validateRestorePoint,
  type AiSettings,
  type BackupSettings,
  type IntegrationSettings,
  type MySecurity,
  type NotificationSettings,
  type RestorePoint,
  type RestoreValidation,
  type SecurityPolicy,
} from '@/services/settings';

type FeatherName = keyof typeof Feather.glyphMap;
type Status = 'loading' | 'ready' | 'error' | 'forbidden';

/** Loads one settings section and tracks loading / error / admin-only (403) state. */
function useSection<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [busy, setBusy] = useState(false);
  const fetchSection = useCallback(() => {
    loader()
      .then((d) => {
        setData(d);
        setStatus('ready');
      })
      .catch((e) => setStatus(isForbidden(e) ? 'forbidden' : 'error'));
  }, [loader]);
  useEffect(fetchSection, [fetchSection]);
  /** Retry / pull-to-refresh: show the loading state again, then re-fetch. */
  const load = () => {
    setStatus('loading');
    fetchSection();
  };

  /** Runs a save; optimistic toggles roll back on failure (same as the website). */
  const save = async (request: () => Promise<T>, optimistic?: Partial<T>, onOk?: (d: T) => void) => {
    if (busy || !data) return;
    const previous = data;
    setBusy(true);
    if (optimistic) setData({ ...data, ...optimistic });
    try {
      const next = await request();
      setData(next);
      onOk?.(next);
    } catch (e) {
      setData(previous);
      Alert.alert('Not saved', apiError(e, 'Could not save this setting. Please try again.'));
    } finally {
      setBusy(false);
    }
  };
  return { data, setData, status, busy, setBusy, load, save };
}

type TfaState = {
  step: null | 'password' | 'verify' | 'disable' | 'codes';
  password: string;
  code: string;
  setup: { secret: string; qrCode: string } | null;
  recoveryCodes: string[];
};
const TFA_IDLE: TfaState = { step: null, password: '', code: '', setup: null, recoveryCodes: [] };

const fmtDate = (d?: string) => (d ? new Date(d).toLocaleString() : '');

export default function SettingsScreen() {
  const notif = useSection<NotificationSettings>(getNotificationSettings);
  const integ = useSection<IntegrationSettings>(getIntegrationSettings);
  const ai = useSection<AiSettings>(getAiSettings);
  const policy = useSection<SecurityPolicy>(getSecurityPolicy);
  const bk = useSection<BackupSettings>(getBackupSettings);

  /* Security — 2FA is per user (any role); the password reminder is an admin policy */
  const sec = useSection<MySecurity>(getMySecurity);
  const mySec = sec.data;
  const loadMySec = () => {
    getMySecurity().then(sec.setData).catch(() => {});
  };
  const [tfa, setTfa] = useState<TfaState>(TFA_IDLE);

  /** Same step machine as the website: password → verify (QR) → codes; or disable. Secrets stay in memory only. */
  const tfaSubmit = async () => {
    if (sec.busy || !tfa.step) return;
    if ((tfa.step === 'password' || tfa.step === 'disable') && !tfa.password) {
      Alert.alert('Two-Factor Authentication', 'Enter your current password.');
      return;
    }
    if (tfa.step === 'verify' && !/^\d{6}$/.test(tfa.code.trim())) {
      Alert.alert('Two-Factor Authentication', 'Enter the 6-digit code from your authenticator app.');
      return;
    }
    if (tfa.step === 'disable' && !tfa.code.trim()) {
      Alert.alert('Two-Factor Authentication', 'Enter an authenticator code or a recovery code.');
      return;
    }
    sec.setBusy(true);
    try {
      if (tfa.step === 'password') {
        const setup = await startTwoFactorSetup(tfa.password);
        setTfa({ ...TFA_IDLE, step: 'verify', setup });
      } else if (tfa.step === 'verify') {
        const res = await enableTwoFactor(tfa.code.trim());
        const { recoveryCodes, ...status } = res || {};
        sec.setData(status);
        setTfa({ ...TFA_IDLE, step: 'codes', recoveryCodes: recoveryCodes || [] });
      } else if (tfa.step === 'disable') {
        sec.setData(await disableTwoFactor(tfa.password, tfa.code));
        setTfa(TFA_IDLE);
        Alert.alert('Two-Factor Authentication', 'Two-factor authentication disabled');
      }
    } catch (e) {
      setTfa((t) => ({ ...t, password: '', code: '' }));
      Alert.alert('Two-Factor Authentication', apiError(e, 'Request failed. Please try again.'));
    } finally {
      sec.setBusy(false);
    }
  };

  const [newApiKey, setNewApiKey] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<{ point: RestorePoint; check: RestoreValidation } | null>(null);
  const [confirmText, setConfirmText] = useState('');

  const refreshAll = () => {
    notif.load();
    integ.load();
    ai.load();
    policy.load();
    bk.load();
    sec.load();
  };

  /* Backup actions return { data, message } — keep the backend's message for the user */
  const bkAction = async (request: () => Promise<{ data: BackupSettings; message?: string }>, fallback: string) => {
    if (bk.busy) return;
    bk.setBusy(true);
    try {
      const res = await request();
      bk.setData(res.data);
      Alert.alert('Backup & Recovery', res.message || fallback);
    } catch (e) {
      Alert.alert('Backup & Recovery', apiError(e, 'Request failed. Please try again.'));
    } finally {
      bk.setBusy(false);
    }
  };

  const beginRestore = async (point: RestorePoint) => {
    if (bk.busy) return;
    bk.setBusy(true);
    try {
      const check = await validateRestorePoint(point.id);
      if (!check?.valid) {
        Alert.alert('Restore point is not valid', (check?.problems || []).join('; ') || 'Validation failed.');
        return;
      }
      setConfirmText('');
      setRestoreTarget({ point, check });
    } catch (e) {
      Alert.alert('Validation failed', apiError(e, 'Could not validate this restore point.'));
    } finally {
      bk.setBusy(false);
    }
  };

  const confirmRestore = () => {
    if (!restoreTarget || confirmText !== 'RESTORE') return;
    const id = restoreTarget.point.id;
    setRestoreTarget(null);
    bkAction(() => restoreFromPoint(id), 'Restore completed');
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader
        onBack
        title="Settings"
        badge="Workspace"
        subtitle="Notifications, security, integrations, AI and backups"
      />

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refreshAll} />}
      >
        {/* APPEARANCE — per device, applies to the whole app immediately */}
        <Card title="Appearance" icon="moon" status="ready" onRetry={() => {}} forbiddenText="">
          <AppearancePicker />
        </Card>

        {/* NOTIFICATIONS */}
        <Card title="Notifications" icon="bell" status={notif.status} onRetry={notif.load} forbiddenText="Only workspace admins can change notification settings.">
          {(
            [
              ['email', 'Email Notifications', 'Receive email updates'],
              ['push', 'Push Notifications', 'In-app alerts for new activity'],
              ['securityAlerts', 'Security Alerts', 'Login and security warnings'],
            ] as const
          ).map(([key, title, desc]) => (
            <ToggleRow
              key={key}
              title={title}
              desc={desc}
              value={!!notif.data?.[key]}
              disabled={notif.busy}
              onChange={(v) => notif.save(() => updateNotificationSettings({ [key]: v }), { [key]: v })}
            />
          ))}
        </Card>

        {/* SECURITY */}
        <Card title="Security" icon="shield" status={sec.status} onRetry={sec.load} forbiddenText="">
          <ToggleRow
            title="Two-Factor Authentication"
            desc="Extra layer of account security"
            value={!!mySec?.twoFactor?.enabled}
            disabled={sec.busy || !!tfa.step}
            onChange={(v) => setTfa({ ...TFA_IDLE, step: v ? 'password' : 'disable' })}
          />

          {tfa.step === 'codes' && (
            <View className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <Text className="text-xs font-semibold text-amber-800">
                Save these recovery codes now — each works once and they won&apos;t be shown again:
              </Text>
              <Text selectable className="mt-2 font-mono text-xs leading-5 text-slate-800">
                {tfa.recoveryCodes.join('\n')}
              </Text>
              <View className="mt-2 flex-row gap-2">
                <SmallButton label="Copy / Share" icon="copy" onPress={() => Share.share({ message: tfa.recoveryCodes.join('\n') })} />
                <SmallButton label="Done" icon="check" onPress={() => setTfa(TFA_IDLE)} />
              </View>
            </View>
          )}

          {(tfa.step === 'password' || tfa.step === 'verify' || tfa.step === 'disable') && (
            <View className="mb-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              {tfa.step === 'verify' && tfa.setup && (
                <View className="mb-2 items-center">
                  <Text className="mb-2 text-xs text-slate-600">Scan with your authenticator app, then enter the 6-digit code.</Text>
                  <Image source={{ uri: tfa.setup.qrCode }} style={{ width: 176, height: 176 }} resizeMode="contain" />
                  <Text selectable className="mt-2 text-xs text-slate-600">
                    Manual key: <Text className="font-mono text-slate-900">{tfa.setup.secret}</Text>
                  </Text>
                </View>
              )}
              {(tfa.step === 'password' || tfa.step === 'disable') && (
                <TextInput
                  value={tfa.password}
                  onChangeText={(password) => setTfa((t) => ({ ...t, password }))}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="current-password"
                  placeholder="Current password"
                  placeholderTextColor="#94a3b8"
                  className="mb-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900"
                />
              )}
              {(tfa.step === 'verify' || tfa.step === 'disable') && (
                <TextInput
                  value={tfa.code}
                  onChangeText={(code) => setTfa((t) => ({ ...t, code }))}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="one-time-code"
                  keyboardType={tfa.step === 'verify' ? 'number-pad' : 'default'}
                  maxLength={tfa.step === 'verify' ? 6 : 64}
                  placeholder={tfa.step === 'disable' ? 'Authenticator code or recovery code' : '6-digit code'}
                  placeholderTextColor="#94a3b8"
                  className="mb-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-900"
                />
              )}
              <View className="flex-row gap-2">
                <SmallButton
                  label={sec.busy ? 'Please wait…' : tfa.step === 'password' ? 'Continue' : tfa.step === 'verify' ? 'Enable 2FA' : 'Disable 2FA'}
                  icon="shield"
                  danger={tfa.step === 'disable'}
                  disabled={sec.busy}
                  onPress={tfaSubmit}
                />
                <SmallButton label="Cancel" icon="x" disabled={sec.busy} onPress={() => setTfa(TFA_IDLE)} />
              </View>
            </View>
          )}

          {mySec?.twoFactor?.enabled && !tfa.step && (
            <Text className="mb-3 text-xs text-slate-500">
              Recovery codes remaining: {mySec.twoFactor.recoveryCodesRemaining ?? '—'}
            </Text>
          )}

          {/* Password reminder — admin-only workspace policy */}
          {policy.status === 'ready' && (
            <ToggleRow
              title="Password Change Reminder"
              desc="Receive reminders to update password"
              value={!!policy.data?.passwordReminder}
              disabled={policy.busy}
              onChange={(v) =>
                policy.save(() => updateSecurityPolicy({ passwordReminder: v }), { passwordReminder: v }, loadMySec)
              }
            />
          )}
          {policy.status === 'loading' && <Text className="mb-2 text-xs text-slate-500">Loading password policy…</Text>}
          {policy.status === 'forbidden' && (
            <Text className="mb-2 text-xs text-amber-600">Only workspace admins can change the password reminder policy.</Text>
          )}
          {policy.status === 'error' && (
            <Text className="mb-2 text-xs text-red-600" onPress={policy.load}>
              Could not load the password policy. <Text className="font-semibold underline">Retry</Text>
            </Text>
          )}
          {mySec?.password && (
            <Text className={`text-xs ${mySec.password.reminderDue ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
              Your password is {mySec.password.ageDays ?? '?'} days old
              {mySec.password.reminderEnabled ? ` (policy: change every ${mySec.password.maxAgeDays} days)` : ''}.
              {mySec.password.reminderDue ? ' Please change it now.' : ''}
            </Text>
          )}
        </Card>

        {/* INTEGRATIONS */}
        <Card title="Integrations" icon="link" status={integ.status} onRetry={integ.load} forbiddenText="Only workspace admins can manage integrations.">
          <ToggleRow
            title="CRM API Access"
            desc="Enable API for external integrations"
            value={!!integ.data?.apiAccess}
            disabled={integ.busy}
            onChange={(v) => integ.save(() => updateIntegrationSettings({ apiAccess: v }), { apiAccess: v })}
          />
          <Text className="mb-2 text-xs text-slate-500">
            API key: {integ.data?.apiKey ? `${integ.data.apiKey.prefix}…` : 'none'}
          </Text>

          {newApiKey && (
            <View className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <Text className="text-xs font-semibold text-amber-800">Copy this key now — it won&apos;t be shown again:</Text>
              <Text selectable className="mt-1 font-mono text-xs text-slate-800">{newApiKey}</Text>
              <View className="mt-2 flex-row gap-2">
                <SmallButton label="Copy / Share" icon="copy" onPress={() => Share.share({ message: newApiKey })} />
                <SmallButton label="Done" icon="check" onPress={() => setNewApiKey(null)} />
              </View>
            </View>
          )}

          <View className="mb-3 flex-row flex-wrap gap-2">
            <SmallButton
              label={integ.data?.apiKey ? 'Regenerate key' : 'Generate key'}
              icon="key"
              disabled={integ.busy}
              onPress={() => {
                const run = () => integ.save(generateApiKey, undefined, (d) => d?.key && setNewApiKey(d.key));
                if (integ.data?.apiKey) {
                  Alert.alert('Regenerate API key?', 'The current key will stop working immediately.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Regenerate', style: 'destructive', onPress: run },
                  ]);
                } else run();
              }}
            />
            {integ.data?.apiKey && (
              <SmallButton
                label="Revoke key"
                icon="x-circle"
                danger
                disabled={integ.busy}
                onPress={() =>
                  Alert.alert('Revoke API key?', 'Integrations using it will stop working immediately.', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Revoke',
                      style: 'destructive',
                      onPress: () => {
                        setNewApiKey(null);
                        integ.save(revokeApiKey);
                      },
                    },
                  ])
                }
              />
            )}
          </View>

          <ToggleRow
            title="Third Party Apps"
            desc="Allow connected third-party applications"
            value={!!integ.data?.thirdPartyApps}
            disabled={integ.busy}
            onChange={(v) => integ.save(() => updateIntegrationSettings({ thirdPartyApps: v }), { thirdPartyApps: v })}
          />
          {integ.data?.providers?.map((p) => (
            <Text key={p.id} className="mt-1 text-xs text-slate-500">
              {p.name}: <Text className="font-semibold text-amber-600">Not available</Text>
              {p.reason ? ` — ${p.reason}` : ''}
            </Text>
          ))}
        </Card>

        {/* AI */}
        <Card title="AI Settings" icon="cpu" status={ai.status} onRetry={ai.load} forbiddenText="Only workspace admins can change AI settings.">
          {ai.data && !ai.data.configured && (
            <Text className="mb-2 text-xs text-amber-600">
              Claude API key is not configured on the server — AI features will return an error until it is set.
            </Text>
          )}
          <ToggleRow
            title="Claude AI Assistant"
            desc="Enable AI assistant features"
            value={!!ai.data?.claude}
            disabled={ai.busy}
            onChange={(v) => ai.save(() => updateAiSettings({ claude: v }), { claude: v })}
          />
          <ToggleRow
            title="AI Suggestions"
            desc="Smart recommendations across the CRM"
            value={!!ai.data?.suggestions}
            disabled={ai.busy}
            onChange={(v) => ai.save(() => updateAiSettings({ suggestions: v }), { suggestions: v })}
          />
        </Card>

        {/* BACKUP & RECOVERY */}
        <Card title="Backup & Recovery" icon="database" status={bk.status} onRetry={bk.load} forbiddenText="Only workspace admins can manage backups.">
          <ToggleRow
            title="Automatic Backup"
            desc="Scheduled backups of workspace data"
            value={!!bk.data?.autoBackup}
            disabled={bk.busy || !bk.data?.autoBackupAvailable}
            onChange={(v) => bkAction(() => updateBackupSettings({ autoBackup: v }), 'Saved')}
          />
          {bk.data && !bk.data.autoBackupAvailable && (
            <Text className="mb-2 text-xs text-amber-600">Unavailable: {bk.data.autoBackupReason}</Text>
          )}

          <ToggleRow
            title="Restore Points"
            desc={`Daily checkpoints of CRM data (keeps the latest ${bk.data?.retention ?? '—'})`}
            value={!!bk.data?.restorePoints}
            disabled={bk.busy}
            onChange={(v) =>
              bkAction(() => updateBackupSettings({ restorePoints: v }), `Restore points ${v ? 'enabled' : 'disabled'}`)
            }
          />
          {bk.data?.scheduler?.lastRunAt ? (
            <Text className="mb-1 text-xs text-slate-500">Last scheduler run: {fmtDate(bk.data.scheduler.lastRunAt)}</Text>
          ) : null}
          {bk.data?.scheduler?.lastError ? (
            <Text className="mb-1 text-xs text-red-600">Last scheduler error: {bk.data.scheduler.lastError}</Text>
          ) : null}

          {bk.data?.restorePoints && (
            <View className="mt-2">
              <SmallButton
                label={bk.busy ? 'Working…' : 'Create restore point now'}
                icon="plus-circle"
                disabled={bk.busy}
                onPress={() => bkAction(createRestorePoint, 'Restore point created')}
              />
              {bk.data.points?.length ? (
                bk.data.points.map((p) => (
                  <View key={p.id} className="mt-3 flex-row items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Text className="flex-1 text-xs text-slate-600">
                      {fmtDate(p.createdAt)} · {p.trigger} ·{' '}
                      <Text className={p.status === 'completed' ? 'text-green-600' : 'text-red-600'}>{p.status}</Text>
                      {p.status === 'completed' ? ` · ${p.totalDocs} records` : p.error ? ` · ${p.error}` : ''}
                    </Text>
                    {p.status === 'completed' && (
                      <SmallButton label="Restore" icon="rotate-ccw" danger disabled={bk.busy} onPress={() => beginRestore(p)} />
                    )}
                  </View>
                ))
              ) : (
                <Text className="mt-3 text-xs text-slate-500">No restore points yet.</Text>
              )}
            </View>
          )}
        </Card>
      </ScrollView>

      {/* RESTORE CONFIRMATION — requires typing RESTORE exactly (same rule as the website/backend) */}
      <Modal visible={!!restoreTarget} transparent animationType="fade" onRequestClose={() => setRestoreTarget(null)}>
        <View className="flex-1 items-center justify-center bg-black/50 p-6">
          <View className="w-full rounded-3xl bg-white p-5">
            <Text className="text-base font-bold text-slate-900">Restore workspace data?</Text>
            <Text className="mt-2 text-sm leading-5 text-slate-600">
              Restore {restoreTarget?.check.totalDocs} records from {fmtDate(restoreTarget?.check.createdAt)}.{'\n\n'}
              This REPLACES this workspace&apos;s current CRM data (users and settings are not affected). Current data is
              saved as a new restore point first.
            </Text>
            <Text className="mt-3 text-xs font-semibold text-slate-700">Type RESTORE to confirm</Text>
            <TextInput
              value={confirmText}
              onChangeText={setConfirmText}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="RESTORE"
              placeholderTextColor="#94a3b8"
              className="mt-1 rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
            />
            <View className="mt-4 flex-row justify-end gap-2">
              <SmallButton label="Cancel" icon="x" onPress={() => setRestoreTarget(null)} />
              <SmallButton label="Restore" icon="rotate-ccw" danger disabled={confirmText !== 'RESTORE'} onPress={confirmRestore} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const THEME_OPTIONS = ['Light', 'Dark', 'System'] as const;

function AppearancePicker() {
  const { preference, setPreference, isDark } = useAppTheme();
  const label = THEME_OPTIONS.find((o) => o.toLowerCase() === preference) ?? 'System';
  return (
    <View>
      <Segmented
        options={THEME_OPTIONS}
        value={label}
        onChange={(v) => setPreference(v.toLowerCase() as ThemePreference)}
      />
      <Text className="-mt-2 text-xs text-slate-500">
        {preference === 'system'
          ? `Following your device setting (currently ${isDark ? 'dark' : 'light'}).`
          : `${label} mode is on for this device.`}
      </Text>
    </View>
  );
}

/* ---------- small local building blocks (same look as Administration cards) ---------- */

function Card({
  title,
  icon,
  status,
  onRetry,
  forbiddenText,
  children,
}: {
  title: string;
  icon: FeatherName;
  status: Status;
  onRetry: () => void;
  forbiddenText: string;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <View className="mb-3 flex-row items-center gap-2">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-indigo-50">
          <Feather name={icon} size={18} color="#4f46e5" />
        </View>
        <Text className="text-base font-bold text-slate-900">{title}</Text>
      </View>
      {status === 'loading' && (
        <View className="flex-row items-center gap-2 py-2">
          <ActivityIndicator size="small" color="#4f46e5" />
          <Text className="text-xs text-slate-500">Loading…</Text>
        </View>
      )}
      {status === 'forbidden' && <Text className="text-xs text-amber-600">{forbiddenText}</Text>}
      {status === 'error' && (
        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-red-600">Could not load these settings.</Text>
          <Pressable onPress={onRetry} hitSlop={8}>
            <Text className="text-xs font-semibold text-indigo-600 underline">Retry</Text>
          </Pressable>
        </View>
      )}
      {status === 'ready' && children}
    </View>
  );
}

function ToggleRow({
  title,
  desc,
  value,
  disabled,
  onChange,
}: {
  title: string;
  desc: string;
  value: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="mb-3 flex-row items-center justify-between gap-3">
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-semibold text-slate-800">{title}</Text>
        <Text className="text-xs text-slate-500">{desc}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} />
    </View>
  );
}

function SmallButton({
  label,
  icon,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  icon: FeatherName;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const theme = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`flex-row items-center gap-1.5 self-start rounded-xl border px-3 py-2 ${
        danger ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-slate-50'
      } ${disabled ? 'opacity-50' : 'active:opacity-80'}`}
    >
      <Feather name={icon} size={14} color={danger ? '#dc2626' : theme.icon('#334155')} />
      <Text className={`text-xs font-semibold ${danger ? 'text-red-600' : 'text-slate-700'}`}>{label}</Text>
    </Pressable>
  );
}
