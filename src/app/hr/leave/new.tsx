import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import DateField from '@/components/ui/DateField';
import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import FormField from '@/components/ui/FormField';
import HrGate from '@/components/ui/HrGate';
import PrimaryButton from '@/components/ui/PrimaryButton';
import Segmented from '@/components/ui/Segmented';
import { useHrProfile } from '@/hooks/use-hr-profile';
import { apiError } from '@/services/profile';
import { applyLeave, calculateLeaveDays, HR_ENUMS, type Employee, type LeaveInput } from '@/services/hr';

const today = () => new Date().toISOString().split('T')[0];

function LeaveForm({ employee }: { employee: Employee }) {
  const [form, setForm] = useState<LeaveInput>({ leaveType: 'Casual Leave', fromDate: today(), toDate: today(), reason: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof LeaveInput>(k: K, v: LeaveInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const days = calculateLeaveDays(form.fromDate, form.toDate);

  const submit = async () => {
    setError('');
    if (!form.fromDate || !form.toDate) return setError('From date and to date are required');
    if (days <= 0) return setError('To date cannot be before from date');
    setSaving(true);
    try {
      await applyLeave(form, employee._id);
      Alert.alert('Leave requested', 'Your request has been sent for approval.');
      router.back();
    } catch (e) {
      setError(apiError(e, 'Failed to apply for leave'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Segmented label="Leave Type" options={HR_ENUMS.leaveType} value={form.leaveType} onChange={(v) => set('leaveType', v)} scroll />
        <DateField label="From Date" value={form.fromDate} onChange={(v) => set('fromDate', v)} />
        <DateField label="To Date" value={form.toDate} onChange={(v) => set('toDate', v)} />
        <View className="mb-4 rounded-2xl bg-indigo-50 px-4 py-3">
          <Text className="text-sm text-indigo-800">
            Total: <Text className="font-bold">{days > 0 ? days : 0}</Text> day{days === 1 ? '' : 's'} (calendar days, inclusive)
          </Text>
        </View>
        <FormField label="Reason" value={form.reason} onChangeText={(v) => set('reason', v)} placeholder="Reason for leave" multiline />
        {error ? <Text className="mb-3 text-sm text-red-600">{error}</Text> : null}
        <PrimaryButton label="Apply for Leave" loading={saving} loadingLabel="Submitting…" onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Apply leave — POST /hr/leaves (server validates dates, overlaps and computes totalDays). */
export default function ApplyLeaveScreen() {
  const hr = useHrProfile();
  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="calendar" title="Apply Leave" badge="Human Resources" subtitle="Request time off" />
      <HrGate {...hr} onRetry={hr.reload}>
        {(e) => <LeaveForm employee={e} />}
      </HrGate>
    </SafeAreaView>
  );
}
