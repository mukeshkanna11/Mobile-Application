import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import QuickAction from '@/components/ui/QuickAction';
import StatCard from '@/components/ui/StatCard';
import { LoadingState, MessageState } from '@/components/ui/StateView';

import {
  fetchDashboard,
  type DashboardData,
  type DashboardRole,
  type DashboardSource,
  isStaffRole,
} from '@/services/dashboard';

/** Automatic reloads on screen focus run at most this often; pull-to-refresh always reloads. */
const FOCUS_RELOAD_MS = 60_000;

type FeatherName = ComponentProps<typeof Feather>['name'];

const inr = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const num = (n: number) => Number(n || 0).toLocaleString('en-IN');
const shortDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString() : '—');

const STATUS_COLORS: Record<string, string> = {
  New: '#3b82f6',
  Contacted: '#f59e0b',
  Qualified: '#22c55e',
  Closed: '#64748b',
};

const TONES = {
  indigo: { tint: 'bg-indigo-50', color: '#4f46e5' },
  emerald: { tint: 'bg-emerald-50', color: '#059669' },
  violet: { tint: 'bg-violet-50', color: '#7c3aed' },
  amber: { tint: 'bg-amber-50', color: '#d97706' },
  sky: { tint: 'bg-sky-50', color: '#0284c7' },
  red: { tint: 'bg-red-50', color: '#dc2626' },
};

const ACTIVITY_ICON: Record<string, { icon: FeatherName; color: string }> = {
  Call: { icon: 'phone', color: '#3b82f6' },
  Email: { icon: 'mail', color: '#8b5cf6' },
  Meeting: { icon: 'calendar', color: '#22c55e' },
  Lead: { icon: 'user-plus', color: '#6366f1' },
};

/** Website quick actions, mapped to the screens that exist in the app. */
const QUICK_ACTIONS: { label: string; icon: FeatherName; to: Href; needs?: DashboardSource; staffOnly?: boolean }[] = [
  { label: 'New Lead', icon: 'user-plus', to: '/lead/new', needs: 'leads' },
  { label: 'Add Client', icon: 'briefcase', to: '/client/new', needs: 'clients' },
  { label: 'Products', icon: 'package', to: '/products', needs: 'products' },
  { label: 'Inventory', icon: 'layers', to: '/inventory', needs: 'inventory' },
  { label: 'Invoices', icon: 'bar-chart-2', to: '/invoices', staffOnly: true },
];

/** Shown instead of a value when the backend denies the data (never a misleading 0). */
const NO_ACCESS = 'No access';

type KpiItem = {
  label: string;
  value: string;
  icon: FeatherName;
  tone: keyof typeof TONES;
  hint?: string;
  danger?: boolean;
  to?: Href;
  /** Data sources the figure is computed from. */
  needs: DashboardSource[];
};

const isDenied = (d: DashboardData, needs: DashboardSource[]) => needs.some((s) => d.restricted[s]);

/** Replace figures this user may not see with a "No access" tile (no link, no hint). */
const gate = (d: DashboardData, k: KpiItem): KpiItem =>
  isDenied(d, k.needs) ? { ...k, value: NO_ACCESS, hint: undefined, danger: false, to: undefined } : k;

function kpiGroups(d: DashboardData): { title: string; items: KpiItem[] }[] {
  const groups: { title: string; items: KpiItem[] }[] = [
    {
      title: 'Revenue',
      items: [
        { label: 'Total Revenue', value: inr(d.totalRevenue), icon: 'credit-card', tone: 'emerald', needs: ['sales'] },
        { label: 'Monthly Average', value: inr(d.monthlyAvg), icon: 'trending-up', tone: 'indigo', needs: ['sales'] },
        { label: 'Won Deal Revenue', value: inr(d.wonRevenue), icon: 'award', tone: 'amber', needs: ['opportunities'] },
        { label: 'Purchase Spend', value: inr(d.purchaseSpend), icon: 'dollar-sign', tone: 'violet', needs: ['purchase'] },
      ],
    },
    {
      title: 'Sales',
      items: [
        { label: 'Total Orders', value: num(d.salesOrders), icon: 'shopping-cart', tone: 'indigo', to: '/sales-orders', needs: ['sales'] },
        { label: 'Delivered', value: num(d.delivered), icon: 'package', tone: 'emerald', to: '/sales-orders', needs: ['sales'] },
        { label: 'Approved', value: num(d.approved), icon: 'calendar', tone: 'sky', to: '/sales-orders', needs: ['sales'] },
        { label: 'Sales Revenue', value: inr(d.totalRevenue), icon: 'credit-card', tone: 'violet', to: '/sales-orders', needs: ['sales'] },
      ],
    },
    {
      // Employees only receive leads/opportunities they own or are assigned to.
      title: d.role === 'employee' ? 'My CRM' : 'CRM',
      items: [
        { label: 'Total Leads', value: num(d.leads), icon: 'users', tone: 'indigo', hint: `${d.qualifiedLeads} qualified`, to: '/leads', needs: ['leads'] },
        { label: 'Clients', value: num(d.clients), icon: 'briefcase', tone: 'sky', hint: `${d.activeClients} active`, to: '/clients', needs: ['clients'] },
        { label: 'Open Opportunities', value: num(d.openOpps), icon: 'target', tone: 'violet', to: '/opportunities', needs: ['opportunities'] },
        { label: 'Pipeline Value', value: inr(d.pipelineValue), icon: 'credit-card', tone: 'emerald', needs: ['opportunities'] },
      ],
    },
    {
      title: 'ERP',
      items: [
        { label: 'Products', value: num(d.products), icon: 'package', tone: 'indigo', to: '/products', needs: ['products'] },
        { label: 'Warehouses', value: num(d.warehouses), icon: 'home', tone: 'sky', to: '/warehouses', needs: ['inventory'] },
        { label: 'Inventory Items', value: num(d.inventoryItems), icon: 'layers', tone: 'violet', to: '/inventory', needs: ['inventory'] },
        { label: 'Purchase Orders', value: num(d.purchaseOrders), icon: 'shopping-cart', tone: 'amber', to: '/purchase-orders', needs: ['purchase'] },
      ],
    },
    {
      title: 'Inventory',
      items: [
        { label: 'Total Units', value: num(d.totalUnits), icon: 'layers', tone: 'indigo', needs: ['inventory'] },
        { label: 'Low Stock', value: num(d.lowStock), icon: 'alert-triangle', tone: 'amber', danger: d.lowStock > 0, needs: ['inventory'] },
        { label: 'Out of Stock', value: num(d.outOfStock), icon: 'x-octagon', tone: 'red', danger: d.outOfStock > 0, needs: ['inventory'] },
        { label: 'Health Score', value: `${d.healthScore}%`, icon: 'shield', tone: 'emerald', needs: ['inventory'] },
      ],
    },
    {
      title: 'Purchase',
      items: [
        { label: 'Total POs', value: num(d.purchaseOrders), icon: 'shopping-cart', tone: 'violet', to: '/purchase-orders', needs: ['purchase'] },
        { label: 'Pending', value: num(d.pendingPO), icon: 'clock', tone: 'amber', to: '/purchase-orders', needs: ['purchase'] },
        { label: 'Completed', value: num(d.completedPO), icon: 'check-circle', tone: 'emerald', to: '/purchase-orders', needs: ['purchase'] },
        { label: 'Total Spend', value: inr(d.purchaseSpend), icon: 'dollar-sign', tone: 'indigo', to: '/purchase-orders', needs: ['purchase'] },
      ],
    },
  ];
  // Drop groups the user cannot see at all; gate individual tiles otherwise.
  return groups
    .filter((g) => g.items.some((k) => !isDenied(d, k.needs)))
    .map((g) => ({ ...g, items: g.items.map((k) => gate(d, k)) }));
}

/** Hero headline figures, minus any the user has no access to. */
function heroStats(d: DashboardData): { label: string; value: string; accent: string }[] {
  const all: { label: string; value: string; accent: string; needs: DashboardSource[] }[] = [
    { label: 'Total Revenue', value: inr(d.totalRevenue), accent: 'text-emerald-300', needs: ['sales'] },
    { label: 'Pipeline Value', value: inr(d.pipelineValue), accent: 'text-indigo-300', needs: ['opportunities'] },
    { label: 'Sales Orders', value: num(d.salesOrders), accent: 'text-white', needs: ['sales'] },
    { label: 'Active Clients', value: num(d.activeClients), accent: 'text-cyan-300', needs: ['clients'] },
  ];
  return all.filter((s) => !isDenied(d, s.needs));
}

const HERO_COPY: Record<DashboardRole, string> = {
  admin:
    'A unified real-time view across CRM and ERP — revenue, sales, pipeline, inventory and procurement in one place.',
  unknown: 'Your account overview. Business figures such as sales, CRM and inventory are available to staff accounts.',
  employee: 'Your leads, pipeline and activities, alongside the sales and inventory figures you can access.',
  client: 'Your account overview. Business figures such as sales, CRM and inventory are available to staff accounts.',
};

/* ================= PRESENTATIONAL HELPERS ================= */

function SectionCard({
  title,
  subtitle,
  badge,
  badgeTone = 'indigo',
  icon,
  action,
  children,
}: {
  title: string;
  icon?: FeatherName;
  subtitle?: string;
  badge?: string;
  badgeTone?: 'indigo' | 'emerald' | 'amber';
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  const badgeStyles = {
    indigo: 'bg-indigo-50 text-indigo-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  }[badgeTone];
  return (
    <View className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <View className="mb-4 flex-row items-start justify-between">
        {icon ? (
          <View className="mr-3 rounded-xl bg-indigo-50 p-2.5">
            <Feather name={icon} size={18} color="#4f46e5" />
          </View>
        ) : null}
        <View className="min-w-0 flex-1 pr-3">
          <Text className="text-base font-semibold text-slate-900">{title}</Text>
          {subtitle ? <Text className="text-xs text-slate-500">{subtitle}</Text> : null}
        </View>
        <View className="shrink-0 flex-row items-center gap-2">
          {badge ? (
            <Text className={`rounded-full px-2.5 py-1 text-xs font-medium ${badgeStyles}`}>
              {badge}
            </Text>
          ) : null}
          {action ? (
            <Pressable onPress={action.onPress} hitSlop={8} className="flex-row items-center">
              <Text className="text-xs font-medium text-indigo-600">{action.label}</Text>
              <Feather name="arrow-up-right" size={14} color="#4f46e5" />
            </Pressable>
          ) : null}
        </View>
      </View>
      {children}
    </View>
  );
}

function Empty({ icon, title, subtitle }: { icon: FeatherName; title: string; subtitle: string }) {
  return (
    <View className="items-center py-8">
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-slate-50">
        <Feather name={icon} size={22} color="#94a3b8" />
      </View>
      <Text className="mt-3 text-sm font-semibold text-slate-700">{title}</Text>
      <Text className="mt-1 text-center text-xs text-slate-400">{subtitle}</Text>
    </View>
  );
}

function HeroStat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1 }} className="rounded-2xl border border-white/10 bg-glass/10 p-4">
      <Text className="text-xs text-slate-300">{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} className={`mt-1.5 text-xl font-bold ${accent}`}>
        {value}
      </Text>
    </View>
  );
}

const compact = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : `${v}`);

/** Vertical bar chart of monthly revenue (last 12 months). */
function RevenueChart({ data }: { data: DashboardData['salesTrend'] }) {
  const rows = data.slice(-12);
  const max = Math.max(...rows.map((r) => r.revenue), 1);
  return (
    <View className="h-48 flex-row items-end" style={{ gap: 6 }}>
      {rows.map((r) => (
        <View key={r.key} className="flex-1 items-center justify-end">
          <Text className="mb-1 text-[9px] text-slate-500" numberOfLines={1}>
            {compact(r.revenue)}
          </Text>
          <View
            className="w-full rounded-t-lg bg-indigo-500"
            style={{ height: Math.max(4, (r.revenue / max) * 140) }}
          />
          <Text className="mt-1 text-[10px] text-slate-500">{r.month}</Text>
        </View>
      ))}
    </View>
  );
}

/** Stacked distribution bar + legend for lead status. */
function LeadStatusChart({ data }: { data: DashboardData['leadStatusData'] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <View>
      <View className="h-4 flex-row overflow-hidden rounded-full">
        {data.map((d) => (
          <View key={d.name} style={{ flex: d.value, backgroundColor: STATUS_COLORS[d.name] ?? '#94a3b8' }} />
        ))}
      </View>
      <View className="mt-4" style={{ gap: 10 }}>
        {data.map((d) => (
          <View key={d.name} className="flex-row items-center">
            <View className="mr-2 h-3 w-3 rounded-full" style={{ backgroundColor: STATUS_COLORS[d.name] ?? '#94a3b8' }} />
            <Text className="flex-1 text-sm text-slate-700">{d.name}</Text>
            <Text className="text-sm font-semibold text-slate-900">{d.value}</Text>
            <Text className="ml-2 w-12 text-right text-xs text-slate-400">
              {Math.round((d.value / total) * 100)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Horizontal stock bars — names stay readable on narrow screens. */
function StockChart({ data }: { data: DashboardData['stockChart'] }) {
  const rows = data.slice().sort((a, b) => b.qty - a.qty).slice(0, 8);
  const max = Math.max(...rows.map((r) => r.qty), 1);
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r, i) => (
        <View key={`${r.name}-${i}`}>
          <View className="mb-1 flex-row justify-between">
            <Text className="flex-1 pr-2 text-xs text-slate-700" numberOfLines={1}>{r.name}</Text>
            <Text className="text-xs font-semibold text-slate-900">{num(r.qty)}</Text>
          </View>
          <View className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <View
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${Math.max(0, (r.qty / max) * 100)}%` }}
            />
          </View>
        </View>
      ))}
      {data.length > rows.length ? (
        <Text className="text-xs text-slate-400">Top {rows.length} of {data.length} items</Text>
      ) : null}
    </View>
  );
}

function RankRow({
  rank,
  title,
  subtitle,
  value,
  filled = false,
}: {
  rank: number;
  title: string;
  subtitle: string;
  value: string;
  filled?: boolean;
}) {
  return (
    <View className="flex-row items-center py-1.5">
      <View className={`h-7 w-7 items-center justify-center rounded-lg ${filled ? 'bg-violet-500' : 'bg-indigo-50'}`}>
        <Text className={`text-xs font-bold ${filled ? 'text-white' : 'text-indigo-600'}`}>{rank}</Text>
      </View>
      <View className="ml-3 min-w-0 flex-1">
        <Text className="text-sm font-medium text-slate-800" numberOfLines={1}>{title}</Text>
        <Text className="text-xs text-slate-500">{subtitle}</Text>
      </View>
      <Text className="ml-2 text-sm font-semibold text-slate-900">{value}</Text>
    </View>
  );
}

/* ================= SCREEN ================= */

export default function DashboardScreen() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const lastAttemptRef = useRef(0);
  const inFlightRef = useRef(false);
  const hasDataRef = useRef(false);

  // On failure the last successful data is kept; `error` then drives an inline
  // banner instead of the full-screen error (shown only when nothing loaded yet).
  const load = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    lastAttemptRef.current = Date.now();
    try {
      const next = await fetchDashboard();
      hasDataRef.current = true;
      setData(next);
      setError('');
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load dashboard');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Reload when the screen regains focus, at most once per FOCUS_RELOAD_MS
  // (always when nothing has loaded yet). Pull-to-refresh / Retry bypass this.
  useFocusEffect(
    useCallback(() => {
      if (hasDataRef.current && Date.now() - lastAttemptRef.current < FOCUS_RELOAD_MS) return;
      load();
    }, [load])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
        <LoadingState label="Loading your dashboard…" />
      </SafeAreaView>
    );
  }

  // Full-screen error only when nothing has loaded yet; otherwise keep the data and show a banner.
  if (!data) {
    return (
      <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
        <MessageState
          icon="alert-triangle"
          tone="error"
          title="Unable to load dashboard"
          message={error}
          actionLabel="Retry"
          onAction={() => {
            setLoading(true);
            load();
          }}
        />
      </SafeAreaView>
    );
  }

  const d = data;
  const lowCount = d.lowStock + d.outOfStock;
  const r = d.restricted;
  const isStaff = isStaffRole(d.role);
  const hero = heroStats(d);
  const groups = kpiGroups(d);
  const quickActions = QUICK_ACTIONS.filter((a) => (a.needs ? !r[a.needs] : true) && (!a.staffOnly || isStaff));
  const showFeed = !r.activities || !r.leads;
  const nothingVisible =
    !groups.length && r.sales && r.leads && r.inventory && r.activities && !quickActions.length;

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* ============ STALE-DATA BANNER (reload failed, last good data kept) ============ */}
        {error ? (
          <View
            accessibilityRole="alert"
            className="mb-4 flex-row items-center rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5"
          >
            <Feather name="alert-circle" size={16} color="#b45309" />
            <Text className="ml-2 flex-1 text-xs text-amber-800" numberOfLines={3}>
              Could not refresh: {error}. Showing data from {d.syncedAt.toLocaleTimeString()}.
            </Text>
            <Pressable onPress={onRefresh} hitSlop={8} accessibilityRole="button" accessibilityLabel="Retry loading dashboard">
              <Text className="ml-2 text-xs font-semibold text-amber-800">Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {/* ============ EXECUTIVE SUMMARY HERO ============ */}
        <LinearGradient
          colors={['#020617', '#0f172a', '#312e81']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 24, overflow: 'hidden', padding: 20 }}
        >
          <View className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-indigo-500/20" />
          <View className="absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-cyan-500/10" />
          <View className="flex-row items-start">
            <LinearGradient
              colors={['#6366f1', '#9333ea']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="bar-chart-2" size={24} color="white" />
            </LinearGradient>
            <View className="ml-3 min-w-0 flex-1">
              <View className="flex-row items-center self-start rounded-full border border-white/10 bg-glass/10 px-2.5 py-1">
                <View className="mr-1.5 h-2 w-2 rounded-full bg-green-400" />
                <Text className="text-[10px] font-semibold uppercase tracking-wider text-white">
                  ReadyTech Executive Overview
                </Text>
              </View>
              <Text className="mt-2 text-2xl font-bold text-white">
                {d.role === 'admin' ? 'Executive Dashboard' : d.role === 'employee' ? 'My Dashboard' : 'Dashboard'}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/more')}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Open menu"
              className="h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-glass/10 active:opacity-80"
            >
              <Feather name="menu" size={18} color="white" />
            </Pressable>
          </View>

          <Text className="mt-3 text-sm leading-5 text-slate-300">{HERO_COPY[d.role]}</Text>

          <View className="mt-4 self-start rounded-2xl border border-white/10 bg-glass/10 px-3 py-2">
            <Text className="text-xs text-slate-400">Last Synced</Text>
            <Text className="text-sm font-semibold text-white">{d.syncedAt.toLocaleString()}</Text>
          </View>

          {hero.length ? (
            <View className="mt-5 flex-row flex-wrap" style={{ gap: 10 }}>
              {hero.map((s) => (
                <HeroStat key={s.label} label={s.label} value={s.value} accent={s.accent} />
              ))}
            </View>
          ) : null}
        </LinearGradient>

        {/* ============ KPI GROUPS ============ */}
        {groups.map((group) => (
          <View key={group.title} className="mt-6">
            <View className="mb-3 flex-row items-center">
              <Text className="text-xs font-bold uppercase tracking-[2px] text-slate-500">
                {group.title} KPIs
              </Text>
              <View className="ml-3 h-px flex-1 bg-slate-200" />
            </View>
            <View className="flex-row flex-wrap" style={{ gap: 12 }}>
              {group.items.map((k) => (
                <View key={k.label} style={{ flexBasis: '47%', flexGrow: 1 }}>
                  <StatCard
                    label={k.label}
                    value={k.value}
                    icon={k.icon}
                    tint={TONES[k.tone].tint}
                    iconColor={TONES[k.tone].color}
                    hint={k.hint}
                    danger={k.danger}
                    onPress={k.to ? () => router.push(k.to!) : undefined}
                  />
                </View>
              ))}
            </View>
          </View>
        ))}

        {/* ============ LIMITED ACCESS (e.g. client accounts) ============ */}
        {nothingVisible ? (
          <SectionCard title="Limited access" subtitle="Your account can't view business figures" icon="lock">
            <Empty
              icon="lock"
              title="Nothing to show here yet"
              subtitle="Sales, CRM and inventory dashboards are available to admin and employee accounts."
            />
          </SectionCard>
        ) : null}

        {/* ============ CHARTS ============ */}
        {!r.sales ? (
        <SectionCard title="Monthly Revenue Trend" subtitle="Consolidated sales revenue by month" badge="Live">
          {d.salesTrend.length ? (
            <RevenueChart data={d.salesTrend} />
          ) : (
            <Empty icon="trending-up" title="No revenue yet" subtitle="Sales revenue will appear here once orders are placed." />
          )}
        </SectionCard>
        ) : null}

        {!r.leads ? (

        <SectionCard title="Lead Status" subtitle="Distribution across the funnel" badge="CRM">
          {d.leadStatusData.length ? (
            <LeadStatusChart data={d.leadStatusData} />
          ) : (
            <Empty icon="users" title="No leads yet" subtitle="Lead insights will appear once leads are added." />
          )}
        </SectionCard>

        ) : null}

        {!r.inventory ? (

        <SectionCard title="Inventory Distribution" subtitle="Current stock levels by product" badge="Real Time">
          {d.stockChart.length ? (
            <StockChart data={d.stockChart} />
          ) : (
            <Empty icon="layers" title="No inventory data" subtitle="Stock levels will appear here once inventory is recorded." />
          )}
        </SectionCard>

        ) : null}

        {/* ============ RECENT SALES + ACTIVITY ============ */}
        {!r.sales ? (
        <SectionCard title="Recent Sales" subtitle="Latest customer orders">
          {d.recentSales.length ? (
            d.recentSales.map((so, i) => (
              <View key={so._id} className={`flex-row items-center py-3 ${i ? 'border-t border-slate-100' : ''}`}>
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-indigo-500">
                  <Text className="text-xs font-bold text-white">
                    {(so.customer?.name || '?').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View className="ml-3 min-w-0 flex-1">
                  <Text className="text-sm font-medium text-slate-800" numberOfLines={1}>
                    {so.customer?.name || 'Unknown Customer'}
                  </Text>
                  <Text className="text-xs text-slate-500" numberOfLines={1}>{so.soNumber || 'Sales Order'}</Text>
                </View>
                <View className="ml-2 items-end">
                  <Text className="text-sm font-semibold text-emerald-600">{inr(so.amount)}</Text>
                  <Text className="text-[11px] text-slate-400">{shortDate(so.createdAt)}</Text>
                </View>
              </View>
            ))
          ) : (
            <Empty icon="shopping-cart" title="No sales yet" subtitle="Recent orders will appear here." />
          )}
        </SectionCard>
        ) : null}

        {showFeed ? (

        <SectionCard
          title="Recent Activities"
          subtitle="Latest CRM interactions"
          action={r.activities ? undefined : { label: 'View all', onPress: () => router.push('/salesforce/activities') }}
        >
          {d.recentActivities.length ? (
            d.recentActivities.map((a, i) => {
              const ic = ACTIVITY_ICON[a.type ?? ''] ?? { icon: 'activity' as const, color: '#94a3b8' };
              return (
                <View key={a.id} className={`flex-row items-center py-3 ${i ? 'border-t border-slate-100' : ''}`}>
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-slate-50">
                    <Feather name={ic.icon} size={15} color={ic.color} />
                  </View>
                  <View className="ml-3 min-w-0 flex-1">
                    <Text className="text-sm font-medium text-slate-800" numberOfLines={1}>{a.title}</Text>
                    <Text className="text-xs text-slate-500" numberOfLines={1}>{a.desc}</Text>
                  </View>
                  <Text className="ml-2 text-[11px] text-slate-400">{shortDate(a.time)}</Text>
                </View>
              );
            })
          ) : (
            <Empty icon="activity" title="No activity yet" subtitle="CRM activity will appear here." />
          )}
        </SectionCard>

        ) : null}

        {/* ============ TOP PRODUCTS + TOP CUSTOMERS ============ */}
        {!r.sales ? (
        <SectionCard title="Top Products" subtitle="Best performers by revenue">
          {d.topProducts.length ? (
            d.topProducts.map((p, i) => (
              <RankRow key={p.name} rank={i + 1} title={p.name} subtitle={`${num(p.units)} units sold`} value={inr(p.revenue)} />
            ))
          ) : (
            <Empty icon="star" title="No product sales" subtitle="Top products appear once orders include items." />
          )}
        </SectionCard>
        ) : null}

        {!r.sales ? (

        <SectionCard title="Top Customers" subtitle="Highest revenue accounts">
          {d.topCustomers.length ? (
            d.topCustomers.map((c, i) => (
              <RankRow key={c.name} rank={i + 1} title={c.name} subtitle={`${num(c.orders)} orders`} value={inr(c.revenue)} filled />
            ))
          ) : (
            <Empty icon="users" title="No customers yet" subtitle="Top customers appear once orders are placed." />
          )}
        </SectionCard>

        ) : null}

        {/* ============ LOW STOCK ALERTS ============ */}
        {!r.inventory ? (
        <SectionCard
          title="Low Stock Alerts"
          subtitle="Items at or below their reorder limit"
          badge={d.lowStockRows.length ? `${lowCount} items` : 'Healthy'}
          badgeTone={d.lowStockRows.length ? 'amber' : 'emerald'}
          action={{ label: 'Manage', onPress: () => router.push('/inventory') }}
        >
          {d.lowStockRows.length ? (
            d.lowStockRows.map((r, i) => {
              const out = r.qty <= 0;
              return (
                <View key={i} className={`flex-row items-center py-2.5 ${i ? 'border-t border-slate-100' : ''}`}>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-medium text-slate-800" numberOfLines={1}>{r.name}</Text>
                    <Text className="text-xs text-slate-500" numberOfLines={1}>
                      {r.warehouse} · Limit {r.limit}
                    </Text>
                  </View>
                  <Text className={`mx-3 text-sm font-semibold ${out ? 'text-red-600' : 'text-amber-600'}`}>{r.qty}</Text>
                  <Text
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      out ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {out ? 'Out of Stock' : 'Low'}
                  </Text>
                </View>
              );
            })
          ) : (
            <Empty icon="shield" title="All stock healthy" subtitle="No products are below their reorder limit." />
          )}
        </SectionCard>
        ) : null}

        {/* ============ QUICK ACTIONS ============ */}
        {quickActions.length > 0 ? (
        <SectionCard title="Quick Actions" subtitle="Jump straight into daily workflows" icon="zap">
          <View className="flex-row flex-wrap" style={{ gap: 10 }}>
            {quickActions.map((a) => (
              <View key={a.label} style={{ width: '31%' }}>
                <QuickAction label={a.label} icon={a.icon} color="#4f46e5" onPress={() => router.push(a.to)} />
              </View>
            ))}
          </View>
        </SectionCard>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
