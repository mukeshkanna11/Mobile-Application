import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Badge from '@/components/ui/Badge';
import { DetailRow, Section } from '@/components/ui/DetailSection';
import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { apiError } from '@/services/profile';
import { cancelLeave, fmtDate, getLeave, statusTone, type Leave } from '@/services/hr';

/** Leave detail + cancel — GET /hr/leaves/:id, PUT /hr/leaves/:id/cancel (own records only). */
export default function LeaveDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [leave, setLeave] = useState<Leave | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setLeave(await getLeave(String(id)));
    } catch (e) {
      setError(apiError(e, 'Failed to fetch leave'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const doCancel = () =>
    Alert.alert('Cancel leave?', 'This withdraws your leave request.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel Leave',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await cancelLeave(String(id));
            await load();
          } catch (e) {
            Alert.alert('Unable to cancel', apiError(e, 'Failed to cancel leave'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const tone = statusTone(leave?.status);
  const cancellable = leave?.status === 'Pending' || leave?.status === 'Approved';

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="calendar" title={leave?.leaveType ?? 'Leave'} badge="Leave Request" />
      {loading ? (
        <LoadingState />
      ) : error || !leave ? (
        <MessageState tone="error" icon="alert-circle" title="Unable to load leave" message={error} actionLabel="Retry" onAction={() => (setLoading(true), load())} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View className="flex-row items-center justify-between rounded-3xl border border-slate-200 bg-white p-4">
            <Text className="text-base font-semibold text-slate-900">
              {leave.totalDays} day{leave.totalDays === 1 ? '' : 's'}
            </Text>
            <Badge label={leave.status} bg={tone.bg} text={tone.text} />
          </View>
          <Section title="Details">
            <DetailRow icon="tag" label="Leave Type" value={leave.leaveType} />
            <DetailRow icon="calendar" label="From" value={fmtDate(leave.fromDate)} />
            <DetailRow icon="calendar" label="To" value={fmtDate(leave.toDate)} />
            <DetailRow icon="file-text" label="Reason" value={leave.reason} />
            <DetailRow icon="clock" label="Requested" value={leave.createdAt ? fmtDate(leave.createdAt) : undefined} />
            <DetailRow icon="check-circle" label="Approved" value={leave.approvedAt ? fmtDate(leave.approvedAt) : undefined} />
            <DetailRow icon="x-circle" label="Rejection Reason" value={leave.rejectionReason} />
          </Section>
          {cancellable ? (
            <View className="mt-6">
              <PrimaryButton label="Cancel Leave" loading={busy} loadingLabel="Cancelling…" onPress={doCancel} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
