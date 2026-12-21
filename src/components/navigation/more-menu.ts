import { Feather } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';

import { CRM_AUTOMATION_MODULES } from '@/services/automations';
import type { HrRole } from '@/services/hr';

export type MenuIcon = keyof typeof Feather.glyphMap;

export interface MenuEntry {
  label: string;
  description: string;
  icon: MenuIcon;
  tint: string;
  color: string;
  route: string;
  activeRoutes?: string[];
  onPress: () => void;
}

export interface MenuSection {
  title: string;
  icon: MenuIcon;
  items: MenuEntry[];
}

type MenuEntryDetails = Omit<MenuEntry, 'route' | 'activeRoutes' | 'onPress'>;

function menuEntry(
  details: MenuEntryDetails,
  href: Href,
  route: string,
  activeRoutes: string[] = [route],
  useNavigate = false
): MenuEntry {
  return {
    ...details,
    route,
    activeRoutes,
    onPress: () => {
      if (useNavigate) router.navigate(href);
      else router.push(href);
    },
  };
}

const ITEMS = {
  dashboard: menuEntry(
    { label: 'Dashboard', description: 'Executive overview across CRM and ERP', icon: 'grid', tint: 'bg-indigo-50', color: '#4f46e5' },
    '/dashboard',
    '/dashboard',
    ['/dashboard'],
    true
  ),
  clients: menuEntry(
    { label: 'Clients', description: 'Customer accounts and contacts', icon: 'users', tint: 'bg-sky-50', color: '#0284c7' },
    '/clients',
    '/clients',
    ['/clients', '/client/[id]', '/client/new', '/client/edit/[id]']
  ),
  leads: menuEntry(
    { label: 'Leads', description: 'Capture, qualify and convert leads', icon: 'target', tint: 'bg-violet-50', color: '#7c3aed' },
    '/leads',
    '/leads',
    ['/leads', '/lead/[id]', '/lead/new', '/lead/edit/[id]']
  ),
  salesforce: menuEntry(
    { label: 'Salesforce', description: 'CRM workspace — dashboard, leads, pipeline and activities', icon: 'trending-up', tint: 'bg-indigo-50', color: '#4f46e5' },
    '/salesforce',
    '/salesforce',
    ['/salesforce', '/salesforce/*']
  ),
  opportunities: menuEntry(
    { label: 'Opportunities', description: 'Sales pipeline, deal stages and follow-ups', icon: 'target', tint: 'bg-violet-50', color: '#7c3aed' },
    '/opportunities',
    '/opportunities',
    ['/opportunities', '/opportunity/[id]', '/opportunity/new', '/opportunity/edit/[id]']
  ),
  salesOrders: menuEntry(
    { label: 'Sales Orders', description: 'ERP sales — customer orders, approval and delivery', icon: 'file-text', tint: 'bg-violet-50', color: '#7c3aed' },
    '/sales-orders',
    '/sales-orders',
    ['/sales-orders', '/sales-order/[id]', '/sales-order/new', '/sales-order/edit/[id]']
  ),
  invoices: menuEntry(
    { label: 'Invoices', description: 'Billing — create, send and track invoices', icon: 'file-text', tint: 'bg-amber-50', color: '#d97706' },
    '/invoices',
    '/invoices',
    ['/invoices', '/invoice/[id]', '/invoice/create']
  ),
  invoiceAnalytics: menuEntry(
    { label: 'Invoice Analytics', description: 'Revenue, collections and invoice trends', icon: 'bar-chart-2', tint: 'bg-amber-50', color: '#d97706' },
    '/invoice/analytics',
    '/invoice/analytics'
  ),
  products: menuEntry(
    { label: 'Products', description: 'Product catalogue, pricing and barcodes', icon: 'package', tint: 'bg-indigo-50', color: '#4f46e5' },
    '/products',
    '/products',
    ['/products', '/product/[id]', '/product/new', '/product/edit/[id]']
  ),
  inventory: menuEntry(
    { label: 'Inventory', description: 'Stock levels by warehouse, stock in/out and export', icon: 'layers', tint: 'bg-rose-50', color: '#e11d48' },
    '/inventory',
    '/inventory'
  ),
  warehouses: menuEntry(
    { label: 'Warehouses', description: 'Storage sites, capacity and contacts', icon: 'home', tint: 'bg-sky-50', color: '#0284c7' },
    '/warehouses',
    '/warehouses',
    ['/warehouses', '/warehouse/[id]', '/warehouse/new', '/warehouse/edit/[id]']
  ),
  stockAdjustment: menuEntry(
    { label: 'Stock Adjustment', description: 'Increase or decrease stock with a reason', icon: 'sliders', tint: 'bg-orange-50', color: '#ea580c' },
    '/stock-adjustment',
    '/stock-adjustment'
  ),
  warehouseTransfer: menuEntry(
    { label: 'Warehouse Transfer', description: 'Move stock between warehouses', icon: 'repeat', tint: 'bg-teal-50', color: '#0d9488' },
    '/warehouse-transfer',
    '/warehouse-transfer'
  ),
  vendors: menuEntry(
    { label: 'Vendors', description: 'ERP suppliers — contacts, setup status and purchasing partners', icon: 'truck', tint: 'bg-amber-50', color: '#d97706' },
    '/vendors',
    '/vendors',
    ['/vendors', '/vendor/[id]', '/vendor/new', '/vendor/edit/[id]']
  ),
  purchaseOrders: menuEntry(
    { label: 'Purchase Orders', description: 'ERP purchasing — vendor orders and stock receipts', icon: 'shopping-cart', tint: 'bg-emerald-50', color: '#059669' },
    '/purchase-orders',
    '/purchase-orders',
    ['/purchase-orders', '/purchase-order/[id]', '/purchase-order/new', '/purchase-order/edit/[id]']
  ),
  whatsapp: menuEntry(
    { label: 'WhatsApp Inbox', description: 'Customer conversations — read and reply', icon: 'message-circle', tint: 'bg-emerald-50', color: '#059669' },
    '/whatsapp',
    '/whatsapp',
    ['/whatsapp', '/whatsapp/*']
  ),
  ai: menuEntry(
    { label: 'AI Tools', description: 'Content, SEO, email, communication and sales recommendations', icon: 'cpu', tint: 'bg-fuchsia-50', color: '#c026d3' },
    '/ai',
    '/ai',
    ['/ai', '/ai/*']
  ),
  integrations: menuEntry(
    { label: 'Integrations', description: 'WhatsApp, Instagram, Facebook / Meta, Email and Shopify', icon: 'grid', tint: 'bg-blue-50', color: '#2563eb' },
    '/integrations',
    '/integrations',
    ['/integrations', '/integrations/*']
  ),
  users: menuEntry(
    { label: 'Users', description: 'Team members, roles and access', icon: 'user-check', tint: 'bg-slate-100', color: '#475569' },
    '/users',
    '/users',
    ['/users', '/user/[id]', '/user/new', '/user/edit/[id]']
  ),
  administration: menuEntry(
    { label: 'Administration', description: 'Security, compliance and audit logs', icon: 'shield', tint: 'bg-cyan-50', color: '#0891b2' },
    '/administration',
    '/administration',
    ['/administration', '/administration/*']
  ),
  profile: menuEntry(
    { label: 'My Profile', description: 'Your details — name and phone', icon: 'user', tint: 'bg-indigo-50', color: '#4f46e5' },
    '/profile',
    '/profile'
  ),
  settings: menuEntry(
    { label: 'Settings', description: 'Notifications, security, integrations, AI and backups', icon: 'settings', tint: 'bg-slate-100', color: '#475569' },
    '/settings',
    '/settings'
  ),
  notifications: menuEntry(
    { label: 'Notifications', description: 'New leads, deals, invoices, orders and security alerts', icon: 'bell', tint: 'bg-rose-50', color: '#e11d48' },
    '/notifications',
    '/notifications'
  ),
  hr: menuEntry(
    { label: 'Human Resources', description: 'My attendance, leaves, expenses, payslips and holidays', icon: 'briefcase', tint: 'bg-teal-50', color: '#0d9488' },
    '/hr',
    '/hr',
    ['/hr', '/hr/*']
  ),
  contact: menuEntry(
    { label: 'Contact Us', description: 'Reach the ReadyTech team of experts', icon: 'phone', tint: 'bg-sky-50', color: '#0284c7' },
    '/contact-us',
    '/contact-us'
  ),
} satisfies Record<string, MenuEntry>;

export function getMoreMenuSections(hrRole: HrRole): MenuSection[] {
  return [
    { title: 'Main', icon: 'home', items: [ITEMS.dashboard] },
    { title: 'CRM', icon: 'users', items: [ITEMS.clients, ITEMS.leads, ITEMS.salesforce, ITEMS.opportunities] },
    { title: 'Sales', icon: 'trending-up', items: [ITEMS.salesOrders] },
    { title: 'Finance', icon: 'dollar-sign', items: [ITEMS.invoices, ITEMS.invoiceAnalytics] },
    { title: 'Inventory', icon: 'layers', items: [ITEMS.products, ITEMS.inventory, ITEMS.warehouses, ITEMS.stockAdjustment, ITEMS.warehouseTransfer] },
    { title: 'Purchasing', icon: 'shopping-cart', items: [ITEMS.vendors, ITEMS.purchaseOrders] },
    { title: 'Communication', icon: 'message-square', items: [ITEMS.whatsapp, ITEMS.ai] },
    { title: 'Integrations', icon: 'link', items: [ITEMS.integrations] },
    {
      title: 'CRM Automations',
      icon: 'zap',
      items: CRM_AUTOMATION_MODULES.map((module) => {
        const href = {
          pathname: '/automations/[module]' as const,
          params: { module: module.module },
        };
        return {
          ...module,
          route: `/automations/${module.module}`,
          activeRoutes: [`/automations/${module.module}`],
          onPress: () => router.push(href),
        };
      }),
    },
    ...(hrRole !== 'none' ? [{ title: 'Human Resources', icon: 'briefcase' as MenuIcon, items: [ITEMS.hr] }] : []),
    { title: 'Administration', icon: 'shield', items: [ITEMS.users, ITEMS.administration] },
    { title: 'Account & Support', icon: 'user', items: [ITEMS.profile, ITEMS.settings, ITEMS.notifications, ITEMS.contact] },
  ];
}
