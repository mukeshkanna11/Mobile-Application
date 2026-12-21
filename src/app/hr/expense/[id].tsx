import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Badge from '@/components/ui/Badge';
import { DetailRow, Section } from '@/components/ui/DetailSection';
import EnterpriseHeader, { HeaderAction } from '@/components/ui/EnterpriseHeader';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { apiError } from '@/services/profile';
import { fmtDate, fmtMoney, getExpense, isExpenseEditable, statusTone, submitExpense, type Expense } from '@/services/hr';

/** Expense detail — GET /hr/expenses/:id; edit + PATCH /submit while Draft/Rejected. */
export default function ExpenseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [exp, setExp] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setExp(await getExpense(String(id)));
    } catch (e) {
      setError(apiError(e, 'Failed to fetch expense'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const doSubmit = () =>
    Alert.alert('Submit expense?', 'Once submitted it goes for approval and cannot be edited.', [
      { text: 'Not yet', style: 'cancel' },
      {
        text: 'Submit',
        onPress: async () => {
          setBusy(true);
          try {
            await submitExpense(String(id));
            await load();
          } catch (e) {
            Alert.alert('Unable to submit', apiError(e, 'Failed to submit expense'));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const editable = isExpenseEditable(exp?.status);
  const tone = statusTone(exp?.status);

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader
        onBack
        icon="credit-card"
        title={exp?.title ?? 'Expense'}
        badge="Expense"
        subtitle={exp?.expenseNumber}
        right={
          editable ? (
            <HeaderAction icon="edit-2" onPress={() => router.push({ pathname: '/hr/expense/edit/[id]', params: { id: String(id) } })} />
          ) : undefined
        }
      />
      {loading ? (
        <LoadingState />
      ) : error || !exp ? (
        <MessageState tone="error" icon="alert-circle" title="Unable to load expense" message={error} actionLabel="Retry" onAction={load} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View className="flex-row items-center justify-between rounded-3xl border border-slate-200 bg-white p-4">
            <Text className="text-2xl font-bold text-slate-900">{fmtMoney(exp.amount, exp.currency)}</Text>
            <Badge label={exp.status} bg={tone.bg} text={tone.text} />
          </View>
          <Section title="Details">
            <DetailRow icon="tag" label="Category" value={exp.category} />
            <DetailRow icon="calendar" label="Expense Date" value={fmtDate(exp.expenseDate)} />
            <DetailRow icon="credit-card" label="Payment Method" value={exp.paymentMethod} />
            <DetailRow icon="shopping-bag" label="Merchant" value={exp.merchantName} />
            <DetailRow icon="hash" label="Bill Number" value={exp.billNumber} />
            <DetailRow icon="file-text" label="Description" value={exp.description} />
            <DetailRow icon="edit-3" label="Notes" value={exp.notes} />
          </Section>
          <Section title="Status">
            <DetailRow icon="send" label="Submitted" value={exp.submittedAt ? fmtDate(exp.submittedAt) : undefined} />
            <DetailRow icon="x-circle" label="Rejection Reason" value={exp.rejectionReason} />
            <DetailRow icon="check-circle" label="Reimbursement Ref" value={exp.reimbursementReference} />
          </Section>
          {editable ? (
            <View className="mt-6">
              <PrimaryButton
                label={exp.status === 'Rejected' ? 'Resubmit for Approval' : 'Submit for Approval'}
                loading={busy}
                loadingLabel="Submitting…"
                onPress={doSubmit}
              />
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
