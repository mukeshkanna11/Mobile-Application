import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import DateField from '@/components/ui/DateField';
import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import FormField from '@/components/ui/FormField';
import HrGate from '@/components/ui/HrGate';
import PrimaryButton from '@/components/ui/PrimaryButton';
import Segmented from '@/components/ui/Segmented';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { useHrProfile } from '@/hooks/use-hr-profile';
import { apiError } from '@/services/profile';
import {
  createExpense,
  emptyExpense,
  expenseToInput,
  getExpense,
  HR_ENUMS,
  isExpenseEditable,
  updateExpense,
  type Employee,
  type ExpenseInput,
} from '@/services/hr';

function ExpenseForm({ employee, id }: { employee: Employee; id?: string }) {
  const [form, setForm] = useState<ExpenseInput>(emptyExpense);
  const [loading, setLoading] = useState(!!id);
  const [locked, setLocked] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof ExpenseInput>(k: K, v: ExpenseInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!id) return;
    getExpense(id)
      .then((e) => {
        if (!isExpenseEditable(e.status)) setLocked(`This expense is ${e.status} and can no longer be edited.`);
        setForm(expenseToInput(e));
      })
      .catch((e) => setLocked(apiError(e, 'Failed to load expense')))
      .finally(() => setLoading(false));
  }, [id]);

  const save = async () => {
    setError('');
    const amount = Number(form.amount);
    if (!form.title.trim()) return setError('Title is required');
    if (!form.amount.trim() || !Number.isFinite(amount) || amount < 0) return setError('Enter a valid amount');
    if (!form.expenseDate) return setError('Expense date is required');
    setSaving(true);
    try {
      if (id) await updateExpense(id, form);
      else await createExpense(form, employee._id);
      router.back();
    } catch (e) {
      setError(apiError(e, 'Failed to save expense'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (locked) return <MessageState icon="lock" title="Not editable" message={locked} />;

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <FormField label="Title" required value={form.title} onChangeText={(v) => set('title', v)} placeholder="e.g. Client visit taxi" />
        <Segmented label="Category" options={HR_ENUMS.expenseCategory} value={form.category} onChange={(v) => set('category', v)} scroll />
        <FormField label="Amount (₹)" required value={form.amount} onChangeText={(v) => set('amount', v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0.00" />
        <DateField label="Expense Date" value={form.expenseDate} onChange={(v) => set('expenseDate', v)} />
        <Segmented label="Payment Method" options={HR_ENUMS.paymentMethod} value={form.paymentMethod} onChange={(v) => set('paymentMethod', v)} scroll />
        <FormField label="Merchant" value={form.merchantName} onChangeText={(v) => set('merchantName', v)} />
        <FormField label="Bill Number" value={form.billNumber} onChangeText={(v) => set('billNumber', v)} />
        <FormField label="Description" value={form.description} onChangeText={(v) => set('description', v)} multiline />
        <FormField label="Notes" value={form.notes} onChangeText={(v) => set('notes', v)} multiline />
        {error ? <Text className="mb-3 text-sm text-red-600">{error}</Text> : null}
        <PrimaryButton label={id ? 'Save Changes' : 'Save as Draft'} loading={saving} loadingLabel="Saving…" onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Create / edit expense — POST /hr/expenses, PUT /hr/expenses/:id (Draft or Rejected only). */
export default function ExpenseFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const hr = useHrProfile();
  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="credit-card" title={id ? 'Edit Expense' : 'New Expense'} badge="Human Resources" subtitle="Saved as draft until you submit" />
      <HrGate {...hr} onRetry={hr.reload}>
        {(e) => <ExpenseForm employee={e} id={id ? String(id) : undefined} />}
      </HrGate>
    </SafeAreaView>
  );
}
