import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getHrRole, getMyEmployee, type Employee, type HrRole } from '@/services/hr';

/**
 * Signed-in user's HR role + linked Employee profile (GET /hr/employees/me).
 * `employee` is null when no profile is linked; self-service screens then show
 * a notice instead of calling per-employee endpoints.
 */
export function useHrProfile() {
  const [role, setRole] = useState<HrRole>('none');
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Silent refresh on focus; the spinner shows only on first load / explicit retry.
  const load = useCallback(async () => {
    setError(false);
    try {
      const r = await getHrRole();
      setRole(r);
      setEmployee(r === 'none' ? null : await getMyEmployee());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const reload = useCallback(() => {
    setLoading(true);
    load();
  }, [load]);

  return { role, employee, loading, error, reload };
}
