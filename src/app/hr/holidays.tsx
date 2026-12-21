import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import HrRecordCard from '@/components/ui/HrRecordCard';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { useHrProfile } from '@/hooks/use-hr-profile';
import { fmtDate, getHolidaysByYear, type Holiday } from '@/services/hr';

/** Company holiday calendar — GET /hr/holidays/year/:year (open to employees, no profile needed). */
export default function HolidaysScreen() {
  const { role, loading: roleLoading } = useHrProfile();
  const [year, setYear] = useState(new Date().getFullYear());
  const [rows, setRows] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      setRows(await getHolidaysByYear(year));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [year]);

  useFocusEffect(
    useCallback(() => {
      if (roleLoading || role === 'none') return;
      load();
    }, [load, role, roleLoading])
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="sun" title="Holidays" badge="Human Resources" subtitle="Company holiday calendar" />
      {roleLoading ? (
        <LoadingState />
      ) : role === 'none' ? (
        <MessageState icon="lock" title="HR not available" message="HR self-service is available to employees and admins." />
      ) : (
        <FlatList
          data={loading || error ? [] : rows}
          keyExtractor={(r) => r._id}
          contentContainerStyle={{ padding: 20, paddingBottom: 40, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => (setRefreshing(true), load())} />}
          ListHeaderComponent={
            <View className="mb-4 flex-row items-center justify-between rounded-3xl border border-slate-200 bg-white p-3">
              <Pressable onPress={() => (setLoading(true), setYear((y) => y - 1))} className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
                <Feather name="chevron-left" size={18} color="#475569" />
              </Pressable>
              <Text className="text-base font-semibold text-slate-900">{year}</Text>
              <Pressable onPress={() => (setLoading(true), setYear((y) => y + 1))} className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
                <Feather name="chevron-right" size={18} color="#475569" />
              </Pressable>
            </View>
          }
          renderItem={({ item }) => {
            const past = new Date(item.date) < today;
            return (
              <HrRecordCard
                icon="sun"
                title={item.name}
                subtitle={`${fmtDate(item.date)} · ${new Date(item.date).toLocaleDateString([], { weekday: 'long' })}`}
                meta={item.description}
                status={past ? 'Past' : item.type}
              />
            );
          }}
          ListEmptyComponent={
            loading ? (
              <LoadingState />
            ) : error ? (
              <MessageState tone="error" icon="alert-circle" title="Failed to fetch holidays" actionLabel="Retry" onAction={load} />
            ) : (
              <MessageState icon="sun" title="No holidays" message={`No holidays published for ${year}.`} />
            )
          }
        />
      )}
    </SafeAreaView>
  );
}
