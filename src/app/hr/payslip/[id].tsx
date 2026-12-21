import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Badge from '@/components/ui/Badge';
import { Section } from '@/components/ui/DetailSection';
import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { apiError } from '@/services/profile';
import { fmtDate, fmtMoney, getPayslip, MONTHS, statusTone, type Payslip } from '@/services/hr';

const EARNINGS: [string, string][] = [
  ['basicSalary', 'Basic Salary'],
  ['hra', 'HRA'],
  ['conveyanceAllowance', 'Conveyance'],
  ['medicalAllowance', 'Medical'],
  ['specialAllowance', 'Special Allowance'],
  ['otherAllowances', 'Other Allowances'],
  ['overtimeAmount', 'Overtime'],
  ['bonus', 'Bonus'],
  ['incentives', 'Incentives'],
  ['otherEarnings', 'Other Earnings'],
];
const DEDUCTIONS: [string, string][] = [
  ['providentFund', 'Provident Fund'],
  ['professionalTax', 'Professional Tax'],
  ['incomeTax', 'Income Tax'],
  ['loanDeduction', 'Loan'],
  ['leaveDeduction', 'Leave Deduction'],
  ['otherDeductions', 'Other Deductions'],
];

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View className="flex-row items-center justify-between border-t border-slate-100 py-2.5">
      <Text className={`text-sm ${bold ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>{label}</Text>
      <Text className={`text-sm ${bold ? 'font-bold text-slate-900' : 'text-slate-800'}`}>{value}</Text>
    </View>
  );
}

/** Payslip detail — GET /hr/payslips/:id (backend allows employees only their own). */
export default function PayslipDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [slip, setSlip] = useState<Payslip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setSlip(await getPayslip(String(id)));
    } catch (e) {
      setError(apiError(e, 'Failed to fetch payslip'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const e = slip?.earnings ?? {};
  const d = slip?.deductions ?? {};
  const tone = statusTone(slip?.status);

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader
        onBack
        icon="file-text"
        title={slip ? `${MONTHS[(slip.month || 1) - 1]} ${slip.year}` : 'Payslip'}
        badge="Payslip"
        subtitle={slip?.payslipNumber}
      />
      {loading ? (
        <LoadingState />
      ) : error || !slip ? (
        <MessageState tone="error" icon="alert-circle" title="Unable to load payslip" message={error} actionLabel="Retry" onAction={() => (setLoading(true), load())} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <View className="items-center rounded-3xl border border-slate-200 bg-white p-5">
            <Text className="text-xs uppercase tracking-wide text-slate-500">Net Salary</Text>
            <Text className="mt-1 text-3xl font-bold text-slate-900">{fmtMoney(slip.netSalary)}</Text>
            {slip.status ? (
              <View className="mt-2">
                <Badge label={slip.status} bg={tone.bg} text={tone.text} />
              </View>
            ) : null}
          </View>
          <Section title="Earnings">
            {EARNINGS.filter(([k]) => Number(e[k]) > 0).map(([k, l]) => (
              <Line key={k} label={l} value={fmtMoney(e[k])} />
            ))}
            <Line label="Gross Salary" value={fmtMoney(e.grossSalary)} bold />
          </Section>
          <Section title="Deductions">
            {DEDUCTIONS.filter(([k]) => Number(d[k]) > 0).map(([k, l]) => (
              <Line key={k} label={l} value={fmtMoney(d[k])} />
            ))}
            <Line label="Total Deductions" value={fmtMoney(d.totalDeductions)} bold />
          </Section>
          <Section title="Payment">
            <Line label="Method" value={String(slip.paymentDetails?.paymentMethod ?? '—')} />
            <Line label="Paid On" value={fmtDate(slip.paymentDetails?.paymentDate as string | undefined)} />
            <Line label="Generated" value={fmtDate(slip.generatedAt)} />
          </Section>
          {slip.notes ? (
            <Section title="Notes">
              <Text className="pb-4 text-sm text-slate-700">{slip.notes}</Text>
            </Section>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
