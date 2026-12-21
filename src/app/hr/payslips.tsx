import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import HrGate from '@/components/ui/HrGate';
import HrRecordCard from '@/components/ui/HrRecordCard';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { useHrProfile } from '@/hooks/use-hr-profile';
import { fmtMoney, getPayslips, MONTHS, type Employee, type Payslip } from '@/services/hr';

/** Own payslips — GET /hr/payslips?employee=<me> (backend pins employees to their own record). */
function PayslipList({ employee }: { employee: Employee }) {
  const [rows, setRows] = useState<Payslip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const list = await getPayslips({ employee: employee._id, limit: 100 });
      setRows([...list.rows].sort((a, b) => b.year - a.year || b.month - a.month));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [employee._id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <FlatList
      data={loading || error ? [] : rows}
      keyExtractor={(r) => r._id}
      contentContainerStyle={{ padding: 20, paddingBottom: 40, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => (setRefreshing(true), load())} />}
      renderItem={({ item }) => (
        <HrRecordCard
          icon="file-text"
          title={`${MONTHS[(item.month || 1) - 1]} ${item.year}`}
          subtitle={`Net ${fmtMoney(item.netSalary)}`}
          meta={item.payslipNumber}
          status={item.status}
          onPress={() => router.push({ pathname: '/hr/payslip/[id]', params: { id: item._id } })}
        />
      )}
      ListEmptyComponent={
        loading ? (
          <LoadingState />
        ) : error ? (
          <MessageState tone="error" icon="alert-circle" title="Failed to fetch payslips" actionLabel="Retry" onAction={load} />
        ) : (
          <MessageState icon="file-text" title="No payslips yet" message="Payslips appear here once payroll is processed." />
        )
      }
    />
  );
}

export default function PayslipsScreen() {
  const hr = useHrProfile();
  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="file-text" title="My Payslips" badge="Human Resources" subtitle="Monthly salary statements" />
      <HrGate {...hr} onRetry={hr.reload}>
        {(e) => <PayslipList employee={e} />}
      </HrGate>
    </SafeAreaView>
  );
}
