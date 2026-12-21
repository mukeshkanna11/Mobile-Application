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
import { fmtDate, getLeaves, HR_ENUMS, type Employee, type Leave } from '@/services/hr';

const FILTERS = ['All', ...HR_ENUMS.leaveStatus] as const;
type Filter = (typeof FILTERS)[number];

/** Own leave requests — GET /hr/leaves?employee=<me>. */
function LeaveList({ employee }: { employee: Employee }) {
  const [rows, setRows] = useState<Leave[]>([]);
  const [status, setStatus] = useState<Filter>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const list = await getLeaves({ employee: employee._id, status: status === 'All' ? undefined : status, limit: 100 });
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
            icon="calendar"
            title={item.leaveType}
            subtitle={`${fmtDate(item.fromDate)} → ${fmtDate(item.toDate)}`}
            meta={`${item.totalDays} day${item.totalDays === 1 ? '' : 's'}${item.reason ? ` · ${item.reason}` : ''}`}
            status={item.status}
            onPress={() => router.push({ pathname: '/hr/leave/[id]', params: { id: item._id } })}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <LoadingState />
          ) : error ? (
            <MessageState tone="error" icon="alert-circle" title="Failed to fetch leaves" actionLabel="Retry" onAction={load} />
          ) : (
            <MessageState icon="calendar" title="No leave requests" message="Tap + to apply for leave." />
          )
        }
      />
      <Pressable
        onPress={() => router.push('/hr/leave/new')}
        className="absolute bottom-6 right-6 h-14 w-14 items-center justify-center rounded-full bg-indigo-600 shadow-lg active:opacity-90"
      >
        <Feather name="plus" size={26} color="#ffffff" />
      </Pressable>
    </View>
  );
}

export default function LeavesScreen() {
  const hr = useHrProfile();
  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="calendar" title="My Leaves" badge="Human Resources" subtitle="Apply, track and cancel leave requests" />
      <HrGate {...hr} onRetry={hr.reload}>
        {(e) => <LeaveList employee={e} />}
      </HrGate>
    </SafeAreaView>
  );
}
