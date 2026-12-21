import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import HrGate from '@/components/ui/HrGate';
import HrRecordCard from '@/components/ui/HrRecordCard';
import Segmented from '@/components/ui/Segmented';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { useHrProfile } from '@/hooks/use-hr-profile';
import { fmtDate, fmtMoney, getExpenses, HR_ENUMS, type Employee, type Expense } from '@/services/hr';

const FILTERS = ['All', ...HR_ENUMS.expenseStatus] as const;
type Filter = (typeof FILTERS)[number];

/** Own expense claims — GET /hr/expenses?employee=<me>. */
function ExpenseList({ employee }: { employee: Employee }) {
  const [rows, setRows] = useState<Expense[]>([]);
  const [status, setStatus] = useState<Filter>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const list = await getExpenses({ employee: employee._id, status: status === 'All' ? undefined : status, limit: 100 });
      setRows(list.rows);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [employee._id, status]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View className="flex-1">
      <FlatList
        data={loading || error ? [] : rows}
        keyExtractor={(r) => r._id}
        contentContainerStyle={{ padding: 20, paddingBottom: 96, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => (setRefreshing(true), load())} />}
        ListHeaderComponent={<Segmented options={FILTERS} value={status} onChange={(v) => (setLoading(true), setStatus(v))} scroll />}
        renderItem={({ item }) => (
          <HrRecordCard
            icon="credit-card"
            title={item.title}
            subtitle={`${fmtMoney(item.amount, item.currency)} · ${item.category}`}
            meta={`${item.expenseNumber ?? ''}${item.expenseNumber ? ' · ' : ''}${fmtDate(item.expenseDate)}`}
            status={item.status}
            onPress={() => router.push({ pathname: '/hr/expense/[id]', params: { id: item._id } })}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <LoadingState />
          ) : error ? (
            <MessageState tone="error" icon="alert-circle" title="Failed to fetch expenses" actionLabel="Retry" onAction={load} />
          ) : (
            <MessageState icon="credit-card" title="No expenses" message="Tap + to create an expense claim." />
          )
        }
      />
      <Pressable
        onPress={() => router.push('/hr/expense/new')}
        className="absolute bottom-6 right-6 h-14 w-14 items-center justify-center rounded-full bg-indigo-600 shadow-lg active:opacity-90"
      >
        <Feather name="plus" size={26} color="#ffffff" />
      </Pressable>
    </View>
  );
}

export default function ExpensesScreen() {
  const hr = useHrProfile();
  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="credit-card" title="My Expenses" badge="Human Resources" subtitle="Create, edit and submit expense claims" />
      <HrGate {...hr} onRetry={hr.reload}>
        {(e) => <ExpenseList employee={e} />}
      </HrGate>
    </SafeAreaView>
  );
}
