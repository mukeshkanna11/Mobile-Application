import API from '@/services/api';
import { getDashboardRole } from '@/services/dashboard';

/**
 * HR self-service data access — mirrors the web service (Frontend/src/services/hr.js)
 * against the same backend mount /api/hr. The backend guard (middlewares/hrAccess.js)
 * is authoritative: for employees every list is pinned to their own Employee record
 * and create calls are filed for them; the UI only hides what they cannot use.
 */

/* ---------------- shared helpers ---------------- */

type Params = Record<string, string | number | boolean | undefined | null>;

/** Strips empty params so we never send `?status=` to the backend. */
const clean = (params: Params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));

export interface ListResult<T> {
  rows: T[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

/** Employees/Leaves return `pagination.pages`, Attendance `pagination.totalPages`; tolerate bare arrays. */
export function readList<T>(data: any): ListResult<T> {
  const rows: T[] = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
  const p = data?.pagination || {};
  return {
    rows,
    page: Number(p.page) || 1,
    limit: Number(p.limit) || rows.length,
    total: Number(p.total) || rows.length,
    pages: Number(p.pages ?? p.totalPages) || 1,
  };
}

/** `{ success, data }` envelope → data. */
const unwrap = <T>(data: any): T => (data && typeof data === 'object' && 'data' in data ? data.data : data) as T;

/** Same values as the backend model enums (and the web HR_ENUMS). */
export const HR_ENUMS = {
  leaveType: [
    'Casual Leave',
    'Sick Leave',
    'Earned Leave',
    'Privilege Leave',
    'Maternity Leave',
    'Paternity Leave',
    'Unpaid Leave',
    'Other',
  ],
  leaveStatus: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
  attendanceStatus: ['Present', 'Absent', 'Half Day', 'Leave', 'Holiday', 'Week Off', 'Late', 'Work From Home'],
  holidayType: ['Public', 'Optional', 'Company'],
  expenseCategory: [
    'Travel',
    'Food',
    'Accommodation',
    'Fuel',
    'Transport',
    'Office Supplies',
    'Communication',
    'Medical',
    'Training',
    'Client Meeting',
    'Other',
  ],
  expenseStatus: ['Draft', 'Submitted', 'Approved', 'Rejected', 'Reimbursed', 'Cancelled'],
  paymentMethod: ['Cash', 'Credit Card', 'Debit Card', 'UPI', 'Bank Transfer', 'Other'],
} as const;

export type LeaveType = (typeof HR_ENUMS.leaveType)[number];
export type ExpenseCategory = (typeof HR_ENUMS.expenseCategory)[number];
export type PaymentMethod = (typeof HR_ENUMS.paymentMethod)[number];

/* ---------------- types (subset of backend models) ---------------- */

export interface Employee {
  _id: string;
  user?: string;
  employeeCode?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  gender?: string;
  dateOfJoining?: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  status?: string;
}

export interface Attendance {
  _id: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  workingMinutes?: number;
  overtimeMinutes?: number;
  status?: string;
  source?: string;
  remarks?: string;
}

export interface AttendanceSummary {
  totalDays: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  leaveDays: number;
  holidayDays: number;
  weekOffDays: number;
  lateDays: number;
  workFromHomeDays: number;
  totalWorkingMinutes: number;
  totalOvertimeMinutes: number;
}

export interface Leave {
  _id: string;
  employee?: string | Employee;
  leaveType: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  reason?: string;
  status: string;
  rejectionReason?: string;
  approvedAt?: string;
  createdAt?: string;
}

export interface Expense {
  _id: string;
  employee?: string | Employee;
  expenseNumber?: string;
  expenseDate: string;
  category: string;
  title: string;
  description?: string;
  amount: number;
  currency?: string;
  paymentMethod?: string;
  merchantName?: string;
  billNumber?: string;
  notes?: string;
  status: string;
  rejectionReason?: string;
  submittedAt?: string;
  reimbursementReference?: string;
}

export interface Holiday {
  _id: string;
  name: string;
  date: string;
  type?: string;
  description?: string;
  isActive?: boolean;
}

export interface Payslip {
  _id: string;
  payslipNumber?: string;
  month: number;
  year: number;
  status?: string;
  earnings?: Record<string, number>;
  deductions?: Record<string, number>;
  netSalary?: number;
  paymentDetails?: { paymentMethod?: string; paymentDate?: string; transactionId?: string; [k: string]: unknown };
  generatedAt?: string;
  notes?: string;
}

/* ---------------- role + own profile ---------------- */

export type HrRole = 'admin' | 'employee' | 'none';

/** HR is available to admins (full) and employees (self-service only). */
export async function getHrRole(): Promise<HrRole> {
  const role = await getDashboardRole();
  return role === 'admin' || role === 'employee' ? role : 'none';
}

/**
 * GET /hr/employees/me — resolved server-side from the session, never from
 * client input. Returns null when no Employee profile is linked (403/404).
 */
export async function getMyEmployee(): Promise<Employee | null> {
  try {
    const { data } = await API.get('/hr/employees/me');
    return unwrap<Employee>(data) ?? null;
  } catch (e: any) {
    const status = e?.response?.status;
    if (status === 403 || status === 404) return null;
    throw e;
  }
}

export const employeeName = (e?: Partial<Employee> | null) =>
  [e?.firstName, e?.lastName].filter(Boolean).join(' ') || e?.email || 'Employee';

/* ---------------- attendance ---------------- */

export async function getAttendance(params: Params) {
  const { data } = await API.get('/hr/attendance', { params: clean(params) });
  return readList<Attendance>(data);
}

export async function getAttendanceSummary(employeeId: string, params: Params) {
  const { data } = await API.get(`/hr/attendance/employee/${employeeId}/summary`, { params: clean(params) });
  return unwrap<AttendanceSummary>(data);
}

/* ---------------- leaves ---------------- */

export async function getLeaves(params: Params) {
  const { data } = await API.get('/hr/leaves', { params: clean(params) });
  return readList<Leave>(data);
}

export async function getLeave(id: string) {
  const { data } = await API.get(`/hr/leaves/${id}`);
  return unwrap<Leave>(data);
}

export async function getLeaveSummary(employeeId: string) {
  const { data } = await API.get(`/hr/leaves/summary/${employeeId}`);
  return unwrap<Record<string, any>>(data);
}

export interface LeaveInput {
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  reason: string;
}

/** POST /hr/leaves — the server computes totalDays and pins `employee` for employees. */
export async function applyLeave(input: LeaveInput, employeeId: string) {
  const { data } = await API.post('/hr/leaves', {
    employee: employeeId,
    leaveType: input.leaveType,
    fromDate: input.fromDate,
    toDate: input.toDate,
    reason: input.reason.trim(),
  });
  return unwrap<Leave>(data);
}

export async function cancelLeave(id: string) {
  const { data } = await API.put(`/hr/leaves/${id}/cancel`, {});
  return unwrap<Leave>(data);
}

/**
 * Preview of the backend rule (leave.controller.js calculateLeaveDays):
 * inclusive calendar days between dates at local midnight. The server value is authoritative.
 */
export function calculateLeaveDays(fromDate: string, toDate: string): number {
  if (!fromDate || !toDate) return 0;
  const from = new Date(fromDate);
  const to = new Date(toDate);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return 0;
  from.setHours(0, 0, 0, 0);
  to.setHours(0, 0, 0, 0);
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

/* ---------------- expenses ---------------- */

export async function getExpenses(params: Params) {
  const { data } = await API.get('/hr/expenses', { params: clean(params) });
  return readList<Expense>(data);
}

export async function getExpense(id: string) {
  const { data } = await API.get(`/hr/expenses/${id}`);
  return unwrap<Expense>(data);
}

export interface ExpenseInput {
  title: string;
  category: ExpenseCategory;
  amount: string;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  merchantName: string;
  billNumber: string;
  description: string;
  notes: string;
}

export const emptyExpense = (): ExpenseInput => ({
  title: '',
  category: 'Travel',
  amount: '',
  expenseDate: new Date().toISOString().split('T')[0],
  paymentMethod: 'Cash',
  merchantName: '',
  billNumber: '',
  description: '',
  notes: '',
});

export const expenseToInput = (e: Expense): ExpenseInput => ({
  title: e.title ?? '',
  category: (e.category as ExpenseCategory) ?? 'Other',
  amount: e.amount != null ? String(e.amount) : '',
  expenseDate: e.expenseDate ? String(e.expenseDate).split('T')[0] : '',
  paymentMethod: (e.paymentMethod as PaymentMethod) ?? 'Cash',
  merchantName: e.merchantName ?? '',
  billNumber: e.billNumber ?? '',
  description: e.description ?? '',
  notes: e.notes ?? '',
});

const expensePayload = (i: ExpenseInput) => ({
  title: i.title.trim(),
  category: i.category,
  amount: Number(i.amount),
  expenseDate: i.expenseDate,
  paymentMethod: i.paymentMethod,
  merchantName: i.merchantName.trim(),
  billNumber: i.billNumber.trim(),
  description: i.description.trim(),
  notes: i.notes.trim(),
});

export async function createExpense(input: ExpenseInput, employeeId: string) {
  const { data } = await API.post('/hr/expenses', { ...expensePayload(input), employee: employeeId });
  return unwrap<Expense>(data);
}

export async function updateExpense(id: string, input: ExpenseInput) {
  const { data } = await API.put(`/hr/expenses/${id}`, expensePayload(input));
  return unwrap<Expense>(data);
}

export async function submitExpense(id: string) {
  const { data } = await API.patch(`/hr/expenses/${id}/submit`, {});
  return unwrap<Expense>(data);
}

/** Backend allows edit/submit only while Draft or Rejected. */
export const isExpenseEditable = (status?: string) => status === 'Draft' || status === 'Rejected';

/* ---------------- payslips ---------------- */

export async function getPayslips(params: Params) {
  const { data } = await API.get('/hr/payslips', { params: clean(params) });
  return readList<Payslip>(data);
}

export async function getPayslip(id: string) {
  const { data } = await API.get(`/hr/payslips/${id}`);
  return unwrap<Payslip>(data);
}

/* ---------------- holidays ---------------- */

export async function getHolidaysByYear(year: number) {
  const { data } = await API.get(`/hr/holidays/year/${year}`);
  return readList<Holiday>(data).rows;
}

/* ---------------- formatting ---------------- */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const fmtDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const fmtTime = (d?: string) =>
  d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

export const fmtMoney = (n?: number, currency = 'INR') =>
  n == null ? '—' : `${currency === 'INR' ? '₹' : `${currency} `}${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const fmtMinutes = (m?: number) => {
  const v = Math.max(0, Number(m) || 0);
  return `${Math.floor(v / 60)}h ${v % 60}m`;
};

/** Badge colours by status (shared across leave / expense / attendance / payslip). */
export function statusTone(status?: string): { bg: string; text: string } {
  switch (status) {
    case 'Approved':
    case 'Present':
    case 'Reimbursed':
    case 'Paid':
      return { bg: 'bg-emerald-50', text: 'text-emerald-700' };
    case 'Pending':
    case 'Submitted':
    case 'Late':
    case 'Half Day':
      return { bg: 'bg-amber-50', text: 'text-amber-700' };
    case 'Rejected':
    case 'Absent':
      return { bg: 'bg-rose-50', text: 'text-rose-700' };
    case 'Cancelled':
      return { bg: 'bg-slate-100', text: 'text-slate-600' };
    default:
      return { bg: 'bg-indigo-50', text: 'text-indigo-700' };
  }
}
