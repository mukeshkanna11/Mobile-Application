import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import HrGate from '@/components/ui/HrGate';
import HrRecordCard from '@/components/ui/HrRecordCard';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { useHrProfile } from '@/hooks/use-hr-profile';
import {
  fmtDate,
  fmtMinutes,
  fmtTime,
  getAttendance,
  getAttendanceSummary,
  MONTHS,
  type Attendance,
  type AttendanceSummary,
  type Employee,
} from '@/services/hr';

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Own attendance for a month: GET /hr/attendance + /hr/attendance/employee/:id/summary. */
function AttendanceBody({ employee }: { employee: Employee }) {
  const [month, setMonth] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [rows, setRows] = useState<Attendance[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    const startDate = iso(month);
    const endDate = iso(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    try {
      const [list, sum] = await Promise.all([
        getAttendance({ employee: employee._id, startDate, endDate, limit: 100 }),
        getAttendanceSummary(employee._id, { startDate, endDate }),
      ]);
      setRows(list.rows);
      setSummary(sum);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [employee._id, month]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const shift = (delta: number) => (setLoading(true), setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1)));
  const isCurrent = (() => {
    const n = new Date();
    return month.getFullYear() === n.getFullYear() && month.getMonth() === n.getMonth();
  })();

  const stats: [string, number | string][] = summary
    ? [
        ['Present', summary.presentDays],
        ['Absent', summary.absentDays],
        ['Half Day', summary.halfDays],
        ['Leave', summary.leaveDays],
        ['Late', summary.lateDays],
        ['WFH', summary.workFromHomeDays],
        ['Worked', fmtMinutes(summary.totalWorkingMinutes)],
        ['Overtime', fmtMinutes(summary.totalOvertimeMinutes)],
      ]
    : [];

  return (
    <FlatList
      data={loading || error ? [] : rows}
      keyExtractor={(r) => r._id}
      contentContainerStyle={{ padding: 20, paddingBottom: 40, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => (setRefreshing(true), load())} />}
      ListHeaderComponent={
        <View>
          <View className="mb-4 flex-row items-center justify-between rounded-3xl border border-slate-200 bg-white p-3">
            <Pressable onPress={() => shift(-1)} className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
              <Feather name="chevron-left" size={18} color="#475569" />
            </Pressable>
            <Text className="text-base font-semibold text-slate-900">
              {MONTHS[month.getMonth()]} {month.getFullYear()}
            </Text>
            <Pressable
              disabled={isCurrent}
              onPress={() => shift(1)}
              className={`h-9 w-9 items-center justify-center rounded-full bg-slate-100 ${isCurrent ? 'opacity-40' : ''}`}
            >
              <Feather name="chevron-right" size={18} color="#475569" />
            </Pressable>
          </View>
          {stats.length ? (
            <View className="mb-4 flex-row flex-wrap rounded-3xl border border-slate-200 bg-white p-2">
              {stats.map(([label, value]) => (
                <View key={label} className="w-1/4 items-center py-2">
                  <Text className="text-base font-bold text-slate-900">{value}</Text>
                  <Text className="text-[11px] text-slate-500">{label}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <HrRecordCard
          icon="clock"
          title={fmtDate(item.date)}
          subtitle={`In ${fmtTime(item.checkIn)} · Out ${fmtTime(item.checkOut)}`}
          meta={item.workingMinutes ? `Worked ${fmtMinutes(item.workingMinutes)}${item.remarks ? ` · ${item.remarks}` : ''}` : item.remarks}
          status={item.status}
        />
      )}
      ListEmptyComponent={
        loading ? (
          <LoadingState />
        ) : error ? (
          <MessageState tone="error" icon="alert-circle" title="Failed to fetch attendance" actionLabel="Retry" onAction={load} />
        ) : (
          <MessageState icon="clock" title="No attendance records" message="No records for this month." />
        )
      }
    />
  );
}

export default function AttendanceScreen() {
  const hr = useHrProfile();
  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="clock" title="My Attendance" badge="Human Resources" subtitle="Attendance records and monthly summary" />
      <HrGate {...hr} onRetry={hr.reload}>
        {(e) => <AttendanceBody employee={e} />}
      </HrGate>
    </SafeAreaView>
  );
}
