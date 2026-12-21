import { Feather } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import { LoadingState, MessageState } from '@/components/ui/StateView';
import { useAppTheme } from '@/hooks/use-app-theme';
import { useHrProfile } from '@/hooks/use-hr-profile';
import { employeeName } from '@/services/hr';

type FeatherName = keyof typeof Feather.glyphMap;

interface HrEntry {
  label: string;
  description: string;
  icon: FeatherName;
  tint: string;
  color: string;
  href: Href;
  /** Needs a linked Employee profile (per-employee endpoints). */
  needsProfile: boolean;
}

const ENTRIES: HrEntry[] = [
  { label: 'My HR Profile', description: 'Employee code, department, designation and joining date', icon: 'user', tint: 'bg-indigo-50', color: '#4f46e5', href: '/hr/profile', needsProfile: true },
  { label: 'Attendance', description: 'Your attendance records and monthly summary', icon: 'clock', tint: 'bg-sky-50', color: '#0284c7', href: '/hr/attendance', needsProfile: true },
  { label: 'Leaves', description: 'Apply for leave, track approval and cancel requests', icon: 'calendar', tint: 'bg-violet-50', color: '#7c3aed', href: '/hr/leaves', needsProfile: true },
  { label: 'Expenses', description: 'Create, edit and submit expense claims', icon: 'credit-card', tint: 'bg-amber-50', color: '#d97706', href: '/hr/expenses', needsProfile: true },
  { label: 'Payslips', description: 'Your monthly payslips and salary breakdown', icon: 'file-text', tint: 'bg-emerald-50', color: '#059669', href: '/hr/payslips', needsProfile: true },
  { label: 'Holidays', description: 'Company holiday calendar by year', icon: 'sun', tint: 'bg-rose-50', color: '#e11d48', href: '/hr/holidays', needsProfile: false },
];

/** HR hub — Menu → Human Resources. Employee self-service; admins also see an admin notice. */
export default function HrHomeScreen() {
  const theme = useAppTheme();
  const { role, employee, loading, error, reload } = useHrProfile();

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader
        onBack
        icon="briefcase"
        title="Human Resources"
        badge={role === 'admin' ? 'Admin' : 'Self-Service'}
        subtitle={employee ? `Signed in as ${employeeName(employee)}` : 'Attendance, leave, expenses and payslips'}
      />

      {loading ? (
        <LoadingState label="Loading HR…" />
      ) : error ? (
        <MessageState tone="error" icon="alert-circle" title="Failed to load HR" message="Check your connection and try again." actionLabel="Retry" onAction={reload} />
      ) : role === 'none' ? (
        <MessageState icon="lock" title="HR not available" message="HR self-service is available to employees and admins." />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {!employee ? (
            <View className="mb-4 rounded-3xl border border-amber-200 bg-amber-50 p-4">
              <View className="flex-row items-center gap-2">
                <Feather name="user-x" size={15} color="#b45309" />
                <Text className="text-sm font-semibold text-amber-800">No employee profile linked</Text>
              </View>
              <Text className="mt-2 text-xs leading-5 text-amber-700">
                Self-service needs an employee record linked to your account. Ask your HR administrator to link one.
              </Text>
            </View>
          ) : null}

          <Text className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">My Workspace</Text>
          {ENTRIES.map((entry) => {
            const disabled = entry.needsProfile && !employee;
            return (
              <Pressable
                key={entry.label}
                disabled={disabled}
                onPress={() => router.push(entry.href)}
                className={`mb-3 flex-row items-center rounded-3xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50 ${disabled ? 'opacity-50' : ''}`}
              >
                <View className={`h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${entry.tint}`}>
                  <Feather name={entry.icon} size={22} color={theme.icon(entry.color)} />
                </View>
                <View className="ml-3 min-w-0 flex-1">
                  <Text className="text-base font-semibold text-slate-900">{entry.label}</Text>
                  <Text className="mt-0.5 text-xs leading-4 text-slate-500">{entry.description}</Text>
                </View>
                <Feather name={disabled ? 'lock' : 'chevron-right'} size={18} color="#cbd5e1" />
              </Pressable>
            );
          })}

          {role === 'admin' ? (
            <View className="mt-2 rounded-3xl border border-indigo-200 bg-indigo-50 p-4">
              <View className="flex-row items-center gap-2">
                <Feather name="shield" size={15} color="#4338ca" />
                <Text className="text-sm font-semibold text-indigo-800">HR Administration</Text>
              </View>
              <Text className="mt-2 text-xs leading-5 text-indigo-700">
                Employee management, approvals, shifts, salary structures, payroll and HR reports are available in the web
                dashboard (/hr).
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
