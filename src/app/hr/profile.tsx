import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DetailRow, Section } from '@/components/ui/DetailSection';
import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import HrGate from '@/components/ui/HrGate';
import { useHrProfile } from '@/hooks/use-hr-profile';
import { employeeName, fmtDate } from '@/services/hr';

/** My HR Profile — GET /hr/employees/me (read-only; edits are made by HR). */
export default function MyHrProfileScreen() {
  const { role, employee, loading, error, reload } = useHrProfile();

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader onBack icon="user" title="My HR Profile" badge="Human Resources" subtitle={employee ? employeeName(employee) : 'Your employee record'} />
      <HrGate role={role} employee={employee} loading={loading} error={error} onRetry={reload}>
        {(e) => (
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            <Section title="Employee">
              <DetailRow icon="user" label="Name" value={employeeName(e)} />
              <DetailRow icon="hash" label="Employee Code" value={e.employeeCode} />
              <DetailRow icon="activity" label="Status" value={e.status} />
              <DetailRow icon="briefcase" label="Employment Type" value={e.employmentType} />
            </Section>
            <Section title="Work">
              <DetailRow icon="grid" label="Department" value={e.department} />
              <DetailRow icon="award" label="Designation" value={e.designation} />
              <DetailRow icon="calendar" label="Date of Joining" value={e.dateOfJoining ? fmtDate(e.dateOfJoining) : undefined} />
            </Section>
            <Section title="Contact">
              <DetailRow icon="mail" label="Email" value={e.email} />
              <DetailRow icon="phone" label="Phone" value={e.phone} />
              <DetailRow icon="user" label="Gender" value={e.gender} />
            </Section>
          </ScrollView>
        )}
      </HrGate>
    </SafeAreaView>
  );
}
