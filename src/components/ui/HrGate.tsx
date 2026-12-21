import type { ReactNode } from 'react';

import { LoadingState, MessageState } from '@/components/ui/StateView';
import type { Employee, HrRole } from '@/services/hr';

/**
 * Shared guard for HR self-service screens: loading / error / no HR access /
 * no linked Employee profile. Children render only with a linked profile.
 */
export default function HrGate({
  role,
  employee,
  loading,
  error,
  onRetry,
  children,
}: {
  role: HrRole;
  employee: Employee | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  children: (employee: Employee) => ReactNode;
}) {
  if (loading) return <LoadingState label="Loading HR profile…" />;
  if (error)
    return (
      <MessageState
        tone="error"
        icon="alert-circle"
        title="Failed to load HR profile"
        message="Check your connection and try again."
        actionLabel="Retry"
        onAction={onRetry}
      />
    );
  if (role === 'none')
    return <MessageState icon="lock" title="HR not available" message="HR self-service is available to employees and admins." />;
  if (!employee)
    return (
      <MessageState
        icon="user-x"
        title="No employee profile linked"
        message="Ask your HR administrator to link an employee record to your account."
      />
    );
  return <>{children(employee)}</>;
}
