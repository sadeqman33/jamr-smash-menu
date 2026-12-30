import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  ChartBar,
  CheckCircle,
  ClockCountdown,
  Copy,
  Crown,
  CurrencyDollar,
  DeviceTabletSpeaker,
  DownloadSimple,
  FloppyDisk,
  GearSix,
  Gift,
  Key,
  LockSimple,
  MagnifyingGlass,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  Receipt,
  RocketLaunch,
  ShieldCheck,
  SignOut,
  Sparkle,
  Storefront,
  Target,
  Trash,
  UsersThree,
  WarningCircle,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from './ui/primitives';
import { TenantIntelModal } from './super/TenantIntelModal';
import {
  PAYMENT_METHOD_AR,
  PaymentRenewalModal,
} from './super/PaymentRenewalModal';
import {
  FeatureOverridesModal,
  OnboardingKitModal,
} from './super/TenantToolsModals';
import { cn } from '../lib/cn';
import {
  apiRequest,
  BILLING_LABELS,
  formatDateShort,
  formatIQD,
  formatTimeAgo,
  PLAN_LABELS,
  toWhatsappLink,
} from '../lib/api';

const ROLE_LABELS = {
  owner: '👑 المالك (Owner)',
  sales: '💼 مبيعات وتجهيز',
  support: '🛠️ دعم فني',
};

const LEAD_STATUS_META = {
  new: { label: 'طلب جديد', cls: 'bg-[#FDF2F1] text-[#C8281D]' },
  demo_sent: { label: 'تم إرسال Demo', cls: 'bg-[#FEF7EC] text-[#B45309]' },
  negotiating: { label: 'قيد المتابعة', cls: 'bg-[#EFF6FF] text-[#1D4ED8]' },
  won: { label: 'تم الاشتراك 🎉', cls: 'bg-[#EEFBF3] text-[#15803D]' },
  archived: { label: 'مؤجّل', cls: 'bg-[#F3F4F6] text-[#6B7280]' },
};

const POS_TYPE_LABELS = {
  gifted_annual: 'هدية سنوي ديوان',
  sold_standalone: 'مباع مستقل',
  included_ownership: 'ضمن عقد تملّك',
  in_stock: 'بالمخزن',
};

const NICHE_LABELS = {
  burger: '🍔 برجر وسماش',
  shawarma: '🌯 شاورما ومشاوي',
  cafe: '☕ كافيه وحلويات',
  pizza: '🍕 بيتزا ومعجنات',
  empty: '📋 منيو فارغ',
  general: '🍽️ مطعم عام',
};

function slugifySuggestion(name) {
  const ascii = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  if (ascii.length >= 2) return ascii;
  return `demo-${Date.now().toString(36).slice(-4)}`;
}

export function SuperAdminDashboard({ onGoLanding, onOpenTenantStore, onOpenTenantAdmin }) {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [loginMode, setLoginMode] = useState('owner'); // 'owner' | 'staff'
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [overview, setOverview] = useState(null);
  const [activeTab, setActiveTab] = useState('finance');
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [tenantSearch, setTenantSearch] = useState('');
  const [tenantStatusFilter, setTenantStatusFilter] = useState('all');
  const [tenantPlanFilter, setTenantPlanFilter] = useState('all');
  const [radarFilter, setRadarFilter] = useState('all');
  const [leadStatusFilter, setLeadStatusFilter] = useState('all');

  // Create Tenant Form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTenant, setNewTenant] = useState({
    slug: '',
    nameAr: '',
    nameEn: '',
    ownerName: '',
    plan: 'azeema',
    isTrial: true,
    trialDays: 7,
    billingCycle: 'monthly',
    templateId: 'burger',
    theme: 'stage',
    phonePrimary: '077',
    addressShort: 'المنصور',
    adminPin: '2026',
    customDomain: '',
    leadId: null,
    recordInitialPay: false,
    initialPayAmount: 50000,
    initialPayMethod: 'zaincash',
    includePosDevice: false,
  });

  // Modals state
  const [intelTenant, setIntelTenant] = useState(null);
  const [paymentModal, setPaymentModal] = useState({ open: false, tenant: null, receipt: null });
  const [overrideTenant, setOverrideTenant] = useState(null);
  const [kitTenant, setKitTenant] = useState(null);

  // Forms inside Finance / POS / CRM / System tabs
  const [newPos, setNewPos] = useState({
    serial: '',
    model: 'Maazab POS 58mm',
    deliveryType: 'in_stock',
    tenantSlug: '',
    unitCost: 150000,
    salePrice: 250000,
    notes: '',
  });
  const [newLead, setNewLead] = useState({
    restaurantName: '',
    ownerName: '',
    phone: '077',
    cityArea: 'بغداد',
    niche: 'burger',
    desiredPlan: 'azeema',
    notes: '',
  });
  const [showAddLead, setShowAddLead] = useState(false);

  const [platformDraft, setPlatformDraft] = useState(null);
  const [broadcastDraft, setBroadcastDraft] = useState({
    enabled: false,
    titleAr: '',
    bodyAr: '',
    targetPlan: 'all',
    ctaLabelAr: 'رقّي باقتك الآن',
    ctaWhatsappText: 'مرحباً فريق مَعزَب، أرغب بترقية باقة مطعمي',
  });
  const [plansDraft, setPlansDraft] = useState([]);
  const [newSuperPass, setNewSuperPass] = useState('');
  const [savingPlatform, setSavingPlatform] = useState(false);
  const [savingPlans, setSavingPlans] = useState(false);

  const [newStaff, setNewStaff] = useState({
    nameAr: '',
    username: '',
    role: 'sales',
    password: '',
  });

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const data = await apiRequest('/api/super/overview');
      setOverview(data);
      setPlatformDraft(data.platform);
      if (data.platform?.broadcastBanner) {
        setBroadcastDraft({
          enabled: Boolean(data.platform.broadcastBanner.enabled),
          titleAr: data.platform.broadcastBanner.titleAr || '',
          bodyAr: data.platform.broadcastBanner.bodyAr || '',
          targetPlan: data.platform.broadcastBanner.targetPlan || 'all',
          ctaLabelAr: data.platform.broadcastBanner.ctaLabelAr || 'تواصل معنا',
          ctaWhatsappText: data.platform.broadcastBanner.ctaWhatsappText || '',
        });
      }
      if (Array.isArray(data.plans)) setPlansDraft(structuredClone(data.plans));
      if (data.session?.staffRole !== 'owner') {
        setActiveTab((prev) =>
          prev === 'finance' || prev === 'ledger' ? 'radar' : prev
        );
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    apiRequest('/api/super/session')
      .then(async (res) => {
        if (res.authenticated) {
          setAuthed(true);
          await loadOverview(true);
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [loadOverview]);

  const session = overview?.session || { staffRole: 'owner', staffName: 'المالك (MS Group)' };
  const isOwner = session.staffRole === 'owner';
  const canSales = isOwner || session.staffRole === 'sales';

  const tenants = overview?.tenants || [];
  const totals = overview?.totals || {};
  const financials = overview?.financials || null;
  const billingLedger = overview?.billingLedger || [];
  const posDevices = overview?.posDevices || [];
  const leads = overview?.leads || [];
  const staffAccounts = overview?.staffAccounts || [];
  const auditLogs = overview?.auditLogs || [];
  const plans = overview?.plans || [];
  const nicheTemplates = overview?.nicheTemplates || [];

  const newLeadsCount = useMemo(
    () => leads.filter((l) => l.status === 'new').length,
    [leads]
  );

  const urgentTenants = useMemo(
    () =>
      tenants.filter((t) =>
        ['expiring_soon', 'grace_period', 'trial_active', 'expired', 'trial_expired'].includes(
          t.lifecycle?.lifecycleState
        )
      ),
    [tenants]
  );

  const filteredTenants = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase();
    return tenants.filter((t) => {
      if (tenantPlanFilter !== 'all' && t.plan !== tenantPlanFilter) return false;
      const ls = t.lifecycle?.lifecycleState;
      if (tenantStatusFilter === 'paid_active' && (t.isTrial || t.lifecycle?.ordersBlocked)) return false;
      if (tenantStatusFilter === 'trial' && !t.isTrial) return false;
      if (tenantStatusFilter === 'expiring' && !['expiring_soon', 'grace_period'].includes(ls)) return false;
      if (tenantStatusFilter === 'blocked' && !t.lifecycle?.ordersBlocked) return false;
      if (!q) return true;
      return (
        String(t.nameAr || '').toLowerCase().includes(q) ||
        String(t.slug || '').toLowerCase().includes(q) ||
        String(t.phonePrimary || '').includes(q) ||
        String(t.cityArea || '').toLowerCase().includes(q)
      );
    });
  }, [tenants, tenantSearch, tenantStatusFilter, tenantPlanFilter]);

  const filteredRadarTenants = useMemo(() => {
    return tenants.filter((t) => {
      if (radarFilter === 'thriving') return t.activity?.status === 'thriving';
      if (radarFilter === 'dormant') return t.activity?.status === 'dormant';
      if (radarFilter === 'no_pixel') return !t.activity?.pixelReady;
      if (radarFilter === 'opportunities') return (t.monitoring?.uncoveredNearbyCount || 0) > 0;
      return true;
    });
  }, [tenants, radarFilter]);

  const filteredLeads = useMemo(
    () => leads.filter((l) => leadStatusFilter === 'all' || l.status === leadStatusFilter),
    [leads, leadStatusFilter]
  );

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      await apiRequest('/api/super/login', {
        method: 'POST',
        body: JSON.stringify({
          username: loginMode === 'staff' ? usernameInput.trim() : 'owner',
          password: passwordInput,
        }),
      });
      setPasswordInput('');
      setAuthed(true);
      await loadOverview(true);
      toast.success('مرحباً بك في غرفة عمليات MS Group 👑');
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await apiRequest('/api/super/logout', { method: 'POST' }).catch(() => {});
    setAuthed(false);
    setOverview(null);
  }

  async function handleCreateTenant(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const payload = {
        ...newTenant,
        isTrial: !isOwner ? true : newTenant.isTrial,
        initialPayment:
          isOwner && !newTenant.isTrial && newTenant.recordInitialPay
            ? {
                record: true,
                amount: Number(newTenant.initialPayAmount || 0),
                paymentMethod: newTenant.initialPayMethod,
                includePosDevice: newTenant.includePosDevice,
              }
            : undefined,
      };
      const res = await apiRequest('/api/super/tenants', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success(`تم إنشاء مطعم "${res.tenant.nameAr}" بنجاح! (/s/${res.tenant.slug})`);
      setShowCreateForm(false);
      setNewTenant({
        slug: '',
        nameAr: '',
        nameEn: '',
        ownerName: '',
        plan: 'azeema',
        isTrial: true,
        trialDays: Number(overview?.platform?.defaultTrialDays || 7),
        billingCycle: 'monthly',
        templateId: 'burger',
        theme: 'stage',
        phonePrimary: '077',
        addressShort: 'المنصور',
        adminPin: '2026',
        customDomain: '',
        leadId: null,
        recordInitialPay: false,
        initialPayAmount: 50000,
        initialPayMethod: 'zaincash',
        includePosDevice: false,
      });
      await loadOverview(true);
      if (res.receipt) {
        setPaymentModal({ open: true, tenant: res.tenant, receipt: res.receipt });
      } else {
        setKitTenant(res.tenant);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handlePatchTenant(slug, patch, successMsg) {
    try {
      await apiRequest(`/api/super/tenants/${slug}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await loadOverview(true);
      toast.success(successMsg || 'تم التحديث');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDeleteTenant(slug, nameAr) {
    if (!window.confirm(`حذف مطعم "${nameAr}" (${slug}) وجميع طلباته نهائياً؟`)) return;
    try {
      await apiRequest(`/api/super/tenants/${slug}`, { method: 'DELETE' });
      await loadOverview(true);
      toast.success('تم حذف المطعم');
    } catch (err) {
      toast.error(err.message);
    }
  }

  function startDemoFromLead(lead) {
    const templateMap = {
      burger: 'burger',
      shawarma: 'shawarma',
      cafe: 'cafe',
      pizza: 'pizza',
      general: 'burger',
    };
    setNewTenant((prev) => ({
      ...prev,
      slug: slugifySuggestion(lead.restaurantName),
      nameAr: lead.restaurantName,
      nameEn: '',
      ownerName: lead.ownerName || '',
      plan: lead.desiredPlan || 'azeema',
      isTrial: true,
      trialDays: Number(overview?.platform?.defaultTrialDays || 7),
      templateId: templateMap[lead.niche] || 'burger',
      theme: lead.niche === 'burger' ? 'stage' : lead.niche === 'cafe' ? 'twoguys' : 'joeburger',
      phonePrimary: lead.phone || '077',
      addressShort: lead.cityArea || 'بغداد',
      adminPin: '2026',
      leadId: lead.id,
    }));
    setActiveTab('tenants');
    setShowCreateForm(true);
    toast.info(`جهّزنا بيانات "${lead.restaurantName}" — راجع الرابط المختصر واضغط إنشاء!`);
  }

  async function handleAddPosDevice(e) {
    e.preventDefault();
    try {
      const target = tenants.find((t) => t.slug === newPos.tenantSlug);
      await apiRequest('/api/super/pos-devices', {
        method: 'POST',
        body: JSON.stringify({
          ...newPos,
          tenantNameAr: target?.nameAr || (newPos.deliveryType === 'in_stock' ? 'بالمخزن' : ''),
        }),
      });
      setNewPos({
        serial: '',
        model: 'Maazab POS 58mm',
        deliveryType: 'in_stock',
        tenantSlug: '',
        unitCost: Number(platformDraft?.posHardwareCost ?? 150000),
        salePrice: Number(platformDraft?.posHardwarePrice ?? 250000),
        notes: '',
      });
      await loadOverview(true);
      toast.success('تم تسجيل جهاز الـ POS بنجاح');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleAddLead(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/super/leads', {
        method: 'POST',
        body: JSON.stringify(newLead),
      });
      setNewLead({
        restaurantName: '',
        ownerName: '',
        phone: '077',
        cityArea: 'بغداد',
        niche: 'burger',
        desiredPlan: 'azeema',
        notes: '',
      });
      setShowAddLead(false);
      await loadOverview(true);
      toast.success('تمت إضافة العميل المحتمل لقسم المبيعات');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSavePlatform(e, extra = {}) {
    if (e) e.preventDefault();
    setSavingPlatform(true);
    try {
      const payload = { ...platformDraft, ...extra };
      if (newSuperPass.trim().length >= 4) payload.newSuperPassword = newSuperPass.trim();
      await apiRequest('/api/super/platform', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setNewSuperPass('');
      await loadOverview(true);
      toast.success('تم حفظ إعدادات المنصة');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPlatform(false);
    }
  }

  async function handleSavePlans(reset = false) {
    setSavingPlans(true);
    try {
      await apiRequest('/api/super/plans', {
        method: 'PATCH',
        body: JSON.stringify(reset ? { reset: true } : { plans: plansDraft }),
      });
      await loadOverview(true);
      toast.success(reset ? 'تمت استعادة الباقات الافتراضية' : 'تم حفظ أسعار ومميزات الباقات بصفحة الهبوط');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPlans(false);
    }
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    try {
      await apiRequest('/api/super/staff', {
        method: 'POST',
        body: JSON.stringify(newStaff),
      });
      setNewStaff({ nameAr: '', username: '', role: 'sales', password: '' });
      await loadOverview(true);
      toast.success('تم إنشاء حساب عضو الفريق بنجاح');
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (checking) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#F6F5F3] text-sm font-semibold text-[#625E58]">
        جاري التحقق من الجلسة...
      </div>
    );
  }

  // ==================== LOGIN SCREEN (OWNER + STAFF MODES) ====================
  if (!authed) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#141413] px-4 text-white">
        <div className="w-full max-w-[420px] rounded-[28px] border border-white/12 bg-[#1D1C1A] p-6 shadow-2xl">
          <div className="text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#C8281D] text-white shadow-lg">
              <ShieldCheck size={30} weight="fill" />
            </div>
            <h1 className="mt-3 m-0 text-xl font-black">غرفة عمليات مَعزَب — Super Admin</h1>
            <p className="mt-1 m-0 text-xs text-white/60">
              MS Group Command Center · المالية · المراقبة · المبيعات
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-black/35 p-1">
            <button
              type="button"
              onClick={() => setLoginMode('owner')}
              className={cn(
                'h-9 rounded-lg text-xs font-extrabold transition-colors',
                loginMode === 'owner' ? 'bg-white text-[#141413]' : 'text-white/65'
              )}
            >
              👑 دخول المالك
            </button>
            <button
              type="button"
              onClick={() => setLoginMode('staff')}
              className={cn(
                'h-9 rounded-lg text-xs font-extrabold transition-colors',
                loginMode === 'staff' ? 'bg-white text-[#141413]' : 'text-white/65'
              )}
            >
              💼 دخول فريق العمل
            </button>
          </div>

          <form onSubmit={handleLogin} className="mt-4 space-y-3">
            {loginMode === 'staff' && (
              <input
                required
                placeholder="اسم المستخدم (username)"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                className="ltr-num h-11 w-full rounded-xl border border-white/15 bg-black/30 px-4 text-center font-mono text-sm font-bold text-white outline-none focus:border-[#F5A623]"
              />
            )}
            <input
              type="password"
              required
              autoFocus
              placeholder={loginMode === 'owner' ? 'كلمة المرور الرئيسية للمالك' : 'كلمة مرور عضو الفريق'}
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className={cn(
                'h-12 w-full rounded-xl border border-white/15 bg-black/30 px-4 text-center text-base font-bold text-white outline-none focus:border-[#F5A623]',
                passwordInput ? 'ltr-num font-mono' : 'tracking-normal'
              )}
            />
            {loginError && (
              <div className="rounded-xl bg-[#C8281D]/20 px-3 py-2 text-center text-xs font-bold text-[#FCA5A5]">
                {loginError}
              </div>
            )}
            <Button type="submit" variant="brand" size="lg" className="w-full" disabled={loggingIn}>
              <LockSimple size={17} weight="bold" />
              <span>{loggingIn ? 'جاري الدخول...' : 'دخول لغرفة العمليات'}</span>
            </Button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={onGoLanding}
              className="text-xs font-semibold text-white/60 underline underline-offset-4 hover:text-white"
            >
              العودة لصفحة مَعزَب الرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navTabs = [
    ...(isOwner ? [{ id: 'finance', label: 'المركز المالي', icon: ChartBar }] : []),
    { id: 'radar', label: 'رادار المراقبة والإعلانات', icon: Target },
    { id: 'tenants', label: `المطاعم (${tenants.length})`, icon: Storefront },
    ...(isOwner ? [{ id: 'ledger', label: 'المدفوعات وPOS', icon: CurrencyDollar }] : []),
    ...(canSales ? [{ id: 'crm', label: 'المبيعات CRM', icon: RocketLaunch, badge: newLeadsCount || null }] : []),
    { id: 'system', label: isOwner ? 'الباقات والفريق والنظام' : 'سجل الحركات', icon: GearSix },
  ];

  return (
    <div dir="rtl" className="min-h-dvh overflow-x-hidden bg-[#F6F5F3] pb-16 text-[#141413]">
      {/* Sticky Executive Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141413] text-white">
        <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-2 px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#C8281D] text-white">
              <Crown size={18} weight="fill" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-black">
                <span className="truncate">{platformDraft?.nameAr || 'مَعزَب'} — Super Admin</span>
                <span className="hidden rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-extrabold text-[#F5A623] sm:inline">
                  {ROLE_LABELS[session.staffRole] || session.staffRole}
                </span>
              </div>
              <div className="truncate text-[10.5px] text-white/60">
                {session.staffName} · {platformDraft?.parentBrand || 'MS Group'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => loadOverview(false)}
              disabled={refreshing}
              title="تحديث البيانات"
              className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/15"
            >
              <ArrowCounterClockwise size={15} weight="bold" className={cn(refreshing && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={onGoLanding}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-2.5 text-xs font-bold text-white hover:bg-white/15"
            >
              <Storefront size={15} weight="bold" />
              <span className="hidden sm:inline">صفحة الباقات</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white hover:bg-[#C8281D]"
              title="تسجيل خروج"
            >
              <SignOut size={16} weight="bold" />
            </button>
          </div>
        </div>

        {/* 6-Tab Navigation Ribbon */}
        <div className="border-t border-white/10 bg-[#1B1A18]">
          <div className="no-scrollbar mx-auto flex max-w-[1160px] items-center gap-1.5 overflow-x-auto px-3 py-2 sm:px-4">
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors',
                    active
                      ? 'bg-[#C8281D] text-white shadow-sm'
                      : 'bg-white/6 text-white/75 hover:bg-white/12 hover:text-white'
                  )}
                >
                  <tab.icon size={15} weight={active ? 'fill' : 'bold'} />
                  <span>{tab.label}</span>
                  {tab.badge ? (
                    <span className="rounded-full bg-[#F5A623] px-1.5 py-0.2 font-mono text-[10px] font-black text-[#141413]">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] space-y-5 px-3 pt-5 sm:px-4">
        {/* ==================== TAB 1: EXECUTIVE FINANCIALS & URGENT RADAR (OWNER ONLY) ==================== */}
        {activeTab === 'finance' && isOwner && financials && (
          <div className="space-y-5">
            {/* Hero Dark MS Group Real Profit Card */}
            <section className="rounded-[26px] bg-gradient-to-l from-[#141413] via-[#1F1A17] to-[#2B1311] p-5 text-white shadow-lg sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623]/18 px-3 py-1 text-[11px] font-extrabold text-[#F5A623]">
                    <Crown size={13} weight="fill" />
                    <span>الأرباح الصافية الحقيقية — MS Group (معزولة عن مبيعات المطاعم)</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline gap-4">
                    <div>
                      <div className="text-[11px] text-white/65">صافي ربحك الفعلي (الإجمالي)</div>
                      <div className="tabular mt-0.5 text-3xl font-black text-[#4ADE80] sm:text-4xl">
                        {formatIQD(financials.netProfitAllTime)}
                      </div>
                    </div>
                    <div className="border-r border-white/15 pr-4">
                      <div className="text-[11px] text-white/65">صافي ربح هذا الشهر</div>
                      <div className="tabular mt-0.5 text-xl font-black text-white">
                        {formatIQD(financials.netProfitMonth)}
                      </div>
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="brand"
                  size="md"
                  onClick={() => setPaymentModal({ open: true, tenant: null, receipt: null })}
                >
                  <Plus size={16} weight="bold" />
                  <span>تحصيل دفعة / عقد / مصروف</span>
                </Button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/10">
                  <div className="text-[10.5px] text-white/65">إجمالي المحصّل (Gross)</div>
                  <div className="tabular mt-1 text-base font-black text-white">
                    {formatIQD(financials.grossCollectedAllTime)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/55">
                    هذا الشهر: {formatIQD(financials.grossCollectedMonth)}
                  </div>
                </div>

                <div className="rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/10">
                  <div className="text-[10.5px] text-white/65">كلفة أجهزة POS والمصاريف</div>
                  <div className="tabular mt-1 text-base font-black text-[#FCA5A5]">
                    -{formatIQD(financials.posHardwareCostAllTime + financials.expensesAllTime)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/55">
                    أجهزة مسلّمة: {financials.posSummary.giftedCount + financials.posSummary.soldCount + financials.posSummary.ownershipIncludedCount}
                  </div>
                </div>

                <div className="rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/10">
                  <div className="text-[10.5px] text-white/65">الدخل الشهري المتكرر (MRR)</div>
                  <div className="tabular mt-1 text-base font-black text-[#F5A623]">
                    {formatIQD(financials.mrr)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/55">
                    ARR سنوي: {formatIQD(financials.arr)}
                  </div>
                </div>

                <div className="rounded-2xl bg-white/8 p-3.5 ring-1 ring-white/10">
                  <div className="text-[10.5px] text-white/65">حجم مبيعات المطاعم (GMV)</div>
                  <div className="tabular mt-1 text-base font-black text-white">
                    {formatIQD(totals.totalRevenue || 0)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/55">
                    {totals.totalOrders || 0} طلب ({totals.totalDeliveryOrders || 0} توصيل)
                  </div>
                </div>
              </div>
            </section>

            {/* Operational Pulse + Payment Methods */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4 lg:col-span-5">
                <h3 className="m-0 text-xs font-extrabold text-[#141413]">توزيع التحصيل حسب طريقة الدفع</h3>
                <div className="mt-3 space-y-2">
                  {Object.entries(financials.byPaymentMethod || {}).map(([pm, val]) => {
                    const pct =
                      financials.grossCollectedAllTime > 0
                        ? Math.round((val / financials.grossCollectedAllTime) * 100)
                        : 0;
                    return (
                      <div key={pm} className="space-y-1 text-xs">
                        <div className="flex justify-between font-bold">
                          <span className="text-[#625E58]">{PAYMENT_METHOD_AR[pm] || pm}</span>
                          <span className="tabular text-[#141413]">
                            {formatIQD(val)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#F1EFEA]">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full rounded-full bg-[#15803D]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Urgent Lifecycle & Churn Alerts */}
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4 lg:col-span-7">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#141413]">
                    <ClockCountdown size={16} weight="fill" className="text-[#C8281D]" />
                    <span>رادار التنبيهات العاجلة (قرب الانتهاء / سماح / تجريبي)</span>
                  </div>
                  <span className="rounded-full bg-[#FDF2F1] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#C8281D]">
                    {urgentTenants.length}
                  </span>
                </div>

                {urgentTenants.length === 0 ? (
                  <div className="rounded-xl bg-[#EEFBF3] p-4 text-center text-xs font-bold text-[#15803D]">
                    ✓ كل المطاعم في وضع سليم — لا توجد اشتراكات قريبة من الانتهاء حالياً
                  </div>
                ) : (
                  <div className="space-y-2">
                    {urgentTenants.map((t) => {
                      const ls = t.lifecycle?.lifecycleState;
                      const remindText = `مرحباً فريق ${t.nameAr} 👋 تذكير لطيف من فريق مَعزَب (MS Group) بخصوص اشتراككم (${t.lifecycle?.labelAr}). جاهزون لتجديد اشتراككم فوراً لضمان استمرار الطلبات بدون أي انقطاع ✨`;
                      return (
                        <div
                          key={t.slug}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECEAE4] bg-[#FAF9F7] px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <strong className="truncate">{t.nameAr}</strong>
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                                  ls === 'grace_period' || ls === 'expired' || ls === 'trial_expired'
                                    ? 'bg-[#FDF2F1] text-[#C8281D]'
                                    : ls === 'trial_active'
                                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                    : 'bg-[#FEF7EC] text-[#B45309]'
                                )}
                              >
                                {t.lifecycle?.labelAr}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10.5px] text-[#625E58]">
                              {PLAN_LABELS[t.plan]} · ينتهي: {formatDateShort(t.expiresAt)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPaymentModal({ open: true, tenant: t, receipt: null })}
                              className="inline-flex h-8 items-center rounded-lg bg-[#15803D] px-2.5 text-[11px] font-extrabold text-white"
                            >
                              تجديد وتحصيل
                            </button>
                            <a
                              href={toWhatsappLink(t.phonePrimary || '', remindText)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-white px-2.5 text-[11px] font-bold text-[#141413]"
                            >
                              <WhatsappLogo size={14} weight="fill" className="text-[#15803D]" />
                              <span>تذكير</span>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: MONITORING, GEOGRAPHIC COVERAGE & AD INTELLIGENCE RADAR ==================== */}
        {activeTab === 'radar' && (
          <div className="space-y-4">
            {/* Radar Summary Header */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                <div className="text-[11px] font-semibold text-[#8E8980]">إجمالي طلبات المنصة</div>
                <div className="tabular mt-1 text-2xl font-black text-[#141413]">
                  {totals.totalOrders || 0}
                </div>
                <div className="text-[10.5px] font-bold text-[#15803D]">
                  وصل فعلياً (مكتمل): {totals.totalCompletedOrders || 0}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                <div className="text-[11px] font-semibold text-[#8E8980]">طلبات التوصيل</div>
                <div className="tabular mt-1 text-2xl font-black text-[#C8281D]">
                  {totals.totalDeliveryOrders || 0}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                <div className="text-[11px] font-semibold text-[#8E8980]">مطاعم خاملة (تحتاج متابعة)</div>
                <div className="tabular mt-1 text-2xl font-black text-[#B45309]">
                  {totals.dormantTenants || 0}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                <div className="text-[11px] font-semibold text-[#8E8980]">مطاعم بدون Pixel إعلانات</div>
                <div className="tabular mt-1 text-2xl font-black text-[#141413]">
                  {tenants.filter((t) => !t.activity?.pixelReady).length}
                </div>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: 'all', label: `كل المطاعم (${tenants.length})` },
                { id: 'thriving', label: 'نشط بقوة 🔥' },
                { id: 'dormant', label: 'خامل يحتاج متابعة ⚠️' },
                { id: 'no_pixel', label: 'بدون Pixel 📵' },
                { id: 'opportunities', label: 'فرص مناطق إعلانية 🎯' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRadarFilter(f.id)}
                  className={cn(
                    'h-8 shrink-0 rounded-full px-3 text-xs font-extrabold transition-colors',
                    radarFilter === f.id
                      ? 'bg-[#141413] text-white'
                      : 'border border-[#E7E4DE] bg-white text-[#625E58]'
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Cross-Tenant Monitoring & Ad Advisory Cards */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {filteredRadarTenants.map((t) => {
                const allP = t.periods?.allTime || {};
                const mon = t.monitoring || {};
                return (
                  <article
                    key={t.slug}
                    className="rounded-2xl border border-[#E7E4DE] bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={t.logoImage || '/images/jamr-logo.jpg'}
                          alt={t.nameAr}
                          className="h-11 w-11 shrink-0 rounded-xl border border-[#ECEAE4] object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="m-0 truncate text-sm font-black text-[#141413]">
                              {t.nameAr}
                            </h3>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                                t.activity?.status === 'thriving'
                                  ? 'bg-[#EEFBF3] text-[#15803D]'
                                  : t.activity?.status === 'moderate'
                                  ? 'bg-[#FEF7EC] text-[#B45309]'
                                  : 'bg-[#FDF2F1] text-[#C8281D]'
                              )}
                            >
                              {t.activity?.labelAr || '—'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#625E58]">
                            آخر طلب: {t.activity?.lastOrderAt ? formatTimeAgo(t.activity.lastOrderAt) : 'لا يوجد'} · أيام نشطة: {t.activity?.activeDays30d || 0} يوم
                          </div>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-extrabold',
                          t.activity?.pixelReady ? 'bg-[#EEFBF3] text-[#15803D]' : 'bg-[#FEF7EC] text-[#B45309]'
                        )}
                      >
                        {t.activity?.pixelReady ? 'Pixel ✓' : 'بدون Pixel'}
                      </span>
                    </div>

                    {/* Key Order Metrics Grid */}
                    <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-[#FAF9F7] p-2.5 text-center text-[11px]">
                      <div>
                        <div className="text-[10px] text-[#8E8980]">الطلبات</div>
                        <div className="ltr-num font-mono text-sm font-black text-[#141413]">
                          {allP.totalOrders || 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#8E8980]">توصيل</div>
                        <div className="ltr-num font-mono text-sm font-black text-[#C8281D]">
                          {allP.deliveryOrders || 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#8E8980]">وصل فعلياً</div>
                        <div className="ltr-num font-mono text-sm font-black text-[#15803D]">
                          {allP.completedOrders || 0}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#8E8980]">الزبائن</div>
                        <div className="ltr-num font-mono text-sm font-black text-[#141413]">
                          {mon.uniqueCustomers || 0}
                        </div>
                      </div>
                    </div>

                    {/* Geographic Coverage & Ad Opportunity Teaser */}
                    <div className="mt-2.5 space-y-1.5 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-extrabold text-[#15803D]">🟢 مغطّى ({mon.coveredAreasCount || 0}):</span>
                        {(mon.topCoveredAreas || []).length > 0 ? (
                          mon.topCoveredAreas.map((a) => (
                            <span key={a.nameAr} className="rounded-md bg-[#EEFBF3] px-1.5 py-0.5 font-bold text-[#14532D]">
                              {a.nameAr} ({a.orders})
                            </span>
                          ))
                        ) : (
                          <span className="text-[#8E8980]">لا توجد طلبات توصيل بعد</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-extrabold text-[#B45309]">🟡 فرص قريبة غير مغطاة ({mon.uncoveredNearbyCount || 0}):</span>
                        {(mon.topOpportunities || []).map((a) => (
                          <span key={a.nameAr} className="rounded-md bg-[#FEF7EC] px-1.5 py-0.5 font-bold text-[#92400E]">
                            {a.nameAr} ({a.distanceKm} كم)
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 border-t border-[#F1EFEA] pt-3">
                      <button
                        type="button"
                        onClick={() => setIntelTenant(t)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141413] text-xs font-extrabold text-white hover:bg-[#C8281D]"
                      >
                        <Target size={15} weight="bold" />
                        <span>فتح رادار المناطق والإعلانات والزبائن</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTenantAdmin(t.slug)}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold text-[#141413]"
                        title="دخول مباشر لإدارة المطعم بدون PIN"
                      >
                        <span>الإدارة 👑</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: TENANTS, TEMPLATES, IMPERSONATION & OVERRIDES ==================== */}
        {activeTab === 'tenants' && (
          <div className="space-y-4">
            {/* Search, Filter & Create Button Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
              <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] px-3">
                <MagnifyingGlass size={16} className="text-[#8E8980]" />
                <input
                  placeholder="ابحث باسم المطعم، الرابط، الموبايل، أو المنطقة..."
                  value={tenantSearch}
                  onChange={(e) => setTenantSearch(e.target.value)}
                  className="h-9 w-full bg-transparent text-xs outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={tenantStatusFilter}
                  onChange={(e) => setTenantStatusFilter(e.target.value)}
                  className="h-9 rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-xs font-bold outline-none"
                >
                  <option value="all">كل الحالات</option>
                  <option value="paid_active">مدفوع فعّال</option>
                  <option value="trial">تجريبي (Trial)</option>
                  <option value="expiring">قرب الانتهاء / سماح</option>
                  <option value="blocked">موقوف / منتهي</option>
                </select>
                <select
                  value={tenantPlanFilter}
                  onChange={(e) => setTenantPlanFilter(e.target.value)}
                  className="h-9 rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-xs font-bold outline-none"
                >
                  <option value="all">كل الباقات</option>
                  <option value="dhiyafa">ضيافة</option>
                  <option value="azeema">عَزيمة</option>
                  <option value="diwan">ديوان</option>
                  <option value="signature">مَعزَب خاص</option>
                </select>

                {canSales && (
                  <Button
                    type="button"
                    variant="brand"
                    size="sm"
                    className="h-9"
                    onClick={() => setShowCreateForm((v) => !v)}
                  >
                    <Plus size={15} weight="bold" />
                    <span>{showCreateForm ? 'إغلاق النموذج' : 'مطعم جديد / Demo'}</span>
                  </Button>
                )}
              </div>
            </div>

            {/* 20-Second Restaurant / Trial Creator with 5 Niche Templates + Clone */}
            {showCreateForm && canSales && (
              <section className="rounded-2xl border-2 border-[#141413] bg-white p-5 shadow-md">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-sm font-black text-[#141413]">
                      إنشاء مطعم جديد أو نسخة تجريبية (Demo) خلال ٢٠ ثانية
                    </h2>
                    <div className="text-[11px] text-[#625E58]">
                      اختر قالب المنيو العراقي المناسب لنوع المطعم حتى يكون جاهزاً للعرض فوراً
                    </div>
                  </div>
                  <div className="inline-flex rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] p-1">
                    <button
                      type="button"
                      onClick={() => setNewTenant((p) => ({ ...p, isTrial: true }))}
                      className={cn(
                        'h-8 rounded-lg px-3 text-xs font-extrabold',
                        newTenant.isTrial ? 'bg-[#1D4ED8] text-white' : 'text-[#625E58]'
                      )}
                    >
                      🧪 تجريبي (Trial)
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => setNewTenant((p) => ({ ...p, isTrial: false }))}
                        className={cn(
                          'h-8 rounded-lg px-3 text-xs font-extrabold',
                          !newTenant.isTrial ? 'bg-[#15803D] text-white' : 'text-[#625E58]'
                        )}
                      >
                        💳 اشتراك مدفوع
                      </button>
                    )}
                  </div>
                </div>

                <form onSubmit={handleCreateTenant} className="space-y-4">
                  {/* Niche Template Picker Cards */}
                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold text-[#141413]">
                      ١. اختر قالب المنيو الجاهز (أو استنسخ من مطعم موجود):
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                      {nicheTemplates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setNewTenant((p) => ({
                              ...p,
                              templateId: tpl.id,
                              theme: tpl.defaultTheme || p.theme,
                            }))
                          }
                          className={cn(
                            'rounded-xl border p-2.5 text-right transition-all',
                            newTenant.templateId === tpl.id
                              ? 'border-[#C8281D] bg-[#FDF2F1] ring-1 ring-[#C8281D]'
                              : 'border-[#E7E4DE] bg-[#FAF9F7]'
                          )}
                        >
                          <div className="text-xs font-extrabold text-[#141413]">{tpl.labelAr}</div>
                          <div className="mt-0.5 text-[10px] leading-snug text-[#625E58]">
                            {tpl.descAr}
                          </div>
                        </button>
                      ))}
                      <div className="rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] p-2.5">
                        <div className="text-xs font-extrabold text-[#141413]">🔄 استنساخ مطعم</div>
                        <select
                          value={newTenant.templateId.startsWith('clone:') ? newTenant.templateId : ''}
                          onChange={(e) => {
                            if (e.target.value) setNewTenant((p) => ({ ...p, templateId: e.target.value }));
                          }}
                          className="mt-1.5 h-7 w-full rounded-lg border border-[#E7E4DE] bg-white px-1.5 text-[10.5px] font-bold"
                        >
                          <option value="">اختر مطعم...</option>
                          {tenants.map((t) => (
                            <option key={t.slug} value={`clone:${t.slug}`}>
                              نسخ من: {t.nameAr}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Basic Restaurant Fields */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <input
                      required
                      placeholder="الرابط المختصر slug (مثلاً pink-burger)"
                      value={newTenant.slug}
                      onChange={(e) =>
                        setNewTenant({
                          ...newTenant,
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                        })
                      }
                      className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none focus:border-[#141413]"
                    />
                    <input
                      required
                      placeholder="اسم المطعم بالعربي (مثلاً شاورما المنصور)"
                      value={newTenant.nameAr}
                      onChange={(e) => setNewTenant({ ...newTenant, nameAr: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none focus:border-[#141413]"
                    />
                    <input
                      placeholder="اسم صاحب المطعم (اختياري)"
                      value={newTenant.ownerName}
                      onChange={(e) => setNewTenant({ ...newTenant, ownerName: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none focus:border-[#141413]"
                    />
                    <input
                      placeholder="رقم موبايل / واتساب المطعم (07...)"
                      value={newTenant.phonePrimary}
                      onChange={(e) => setNewTenant({ ...newTenant, phonePrimary: e.target.value })}
                      className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                    />
                    <input
                      placeholder="المنطقة (مثلاً المنصور، الكرادة، زيونة)"
                      value={newTenant.addressShort}
                      onChange={(e) => setNewTenant({ ...newTenant, addressShort: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none"
                    />
                    <input
                      placeholder="PIN لوحة الإدارة (مثلاً 2026)"
                      value={newTenant.adminPin}
                      onChange={(e) => setNewTenant({ ...newTenant, adminPin: e.target.value })}
                      className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                    />

                    <select
                      value={newTenant.plan}
                      onChange={(e) => {
                        const pl = e.target.value;
                        const pObj = plans.find((x) => x.id === pl);
                        setNewTenant({
                          ...newTenant,
                          plan: pl,
                          billingCycle: pl === 'signature' ? 'lifetime' : newTenant.billingCycle,
                          initialPayAmount:
                            pl === 'signature'
                              ? 1500000
                              : newTenant.billingCycle === 'annual'
                              ? pObj?.annualPrice || 500000
                              : pObj?.monthlyPrice || 50000,
                        });
                      }}
                      className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none"
                    >
                      <option value="dhiyafa">مَعزَب ضيافة (25,000 د.ع)</option>
                      <option value="azeema">مَعزَب عَزيمة (50,000 د.ع)</option>
                      <option value="diwan">دِيوان المَعزَب (100,000 د.ع)</option>
                      <option value="signature">مَعزَب خاص (تملّك دائم)</option>
                    </select>

                    {newTenant.isTrial ? (
                      <div className="flex items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-bold text-[#1D4ED8]">
                        <span>مدة التجربة (يوم):</span>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={newTenant.trialDays}
                          onChange={(e) =>
                            setNewTenant({ ...newTenant, trialDays: Number(e.target.value) || 7 })
                          }
                          className="ltr-num h-7 w-16 rounded-lg border border-[#93C5FD] bg-white px-2 text-center font-mono text-xs font-black text-[#141413]"
                        />
                      </div>
                    ) : (
                      <select
                        value={newTenant.billingCycle}
                        disabled={newTenant.plan === 'signature'}
                        onChange={(e) => {
                          const cy = e.target.value;
                          const pObj = plans.find((x) => x.id === newTenant.plan);
                          setNewTenant({
                            ...newTenant,
                            billingCycle: cy,
                            initialPayAmount:
                              cy === 'annual' ? pObj?.annualPrice || 500000 : pObj?.monthlyPrice || 50000,
                            includePosDevice: newTenant.plan === 'diwan' && cy === 'annual',
                          });
                        }}
                        className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none disabled:opacity-50"
                      >
                        <option value="monthly">اشتراك شهري (30 يوم)</option>
                        <option value="annual">اشتراك سنوي (365 يوم)</option>
                        <option value="lifetime">تملّك دائم (بدون انتهاء)</option>
                      </select>
                    )}

                    <select
                      value={newTenant.theme}
                      onChange={(e) => setNewTenant({ ...newTenant, theme: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none"
                    >
                      <option value="stage">ثيم: المجسّم الحي (3D Stage)</option>
                      <option value="clean">ثيم: العصري النظيف</option>
                      <option value="joeburger">ثيم: الكريمي الدافئ</option>
                      <option value="twoguys">ثيم: البوتيك الزمردي</option>
                    </select>
                  </div>

                  {/* Optional Initial Payment Recording (Owner + Paid Mode) */}
                  {isOwner && !newTenant.isTrial && (
                    <div className="rounded-2xl border border-[#BBE9CB] bg-[#EEFBF3] p-3 text-xs">
                      <label className="flex cursor-pointer items-center justify-between font-extrabold text-[#14532D]">
                        <span>💳 تسجيل الدفعة بالسجل المالي وإصدار وصل استلام فوراً</span>
                        <input
                          type="checkbox"
                          checked={newTenant.recordInitialPay}
                          onChange={(e) =>
                            setNewTenant({ ...newTenant, recordInitialPay: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#15803D]"
                        />
                      </label>
                      {newTenant.recordInitialPay && (
                        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <input
                            type="number"
                            step={5000}
                            value={newTenant.initialPayAmount}
                            onChange={(e) =>
                              setNewTenant({ ...newTenant, initialPayAmount: Number(e.target.value) || 0 })
                            }
                            className="ltr-num h-9 rounded-xl border border-[#86EFAC] bg-white px-3 font-mono font-bold"
                          />
                          <select
                            value={newTenant.initialPayMethod}
                            onChange={(e) =>
                              setNewTenant({ ...newTenant, initialPayMethod: e.target.value })
                            }
                            className="h-9 rounded-xl border border-[#86EFAC] bg-white px-2.5 font-bold"
                          >
                            <option value="zaincash">زين كاش</option>
                            <option value="cash">كاش</option>
                            <option value="qicard">كي كارد</option>
                            <option value="fib">FIB</option>
                            <option value="transfer">حوالة</option>
                          </select>
                          <label className="flex items-center gap-1.5 rounded-xl border border-[#86EFAC] bg-white px-3 font-bold text-[#141413]">
                            <input
                              type="checkbox"
                              checked={newTenant.includePosDevice}
                              onChange={(e) =>
                                setNewTenant({ ...newTenant, includePosDevice: e.target.checked })
                              }
                            />
                            <span>شمل جهاز POS</span>
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Button type="submit" variant="brand" size="md" disabled={creating} className="flex-1 sm:flex-none">
                      <Sparkle size={15} weight="fill" />
                      <span>
                        {creating
                          ? 'جاري الإنشاء...'
                          : newTenant.isTrial
                          ? 'إنشاء نسخة تجريبية حية الآن'
                          : 'إنشاء وتفعيل المطعم فوراً'}
                      </span>
                    </Button>
                    <Button type="button" variant="outline" size="md" onClick={() => setShowCreateForm(false)}>
                      إلغاء
                    </Button>
                  </div>
                </form>
              </section>
            )}

            {/* Tenants Grid */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredTenants.map((t) => {
                const ls = t.lifecycle?.lifecycleState;
                const overrideCount = Object.keys(t.featureOverrides || {}).length;
                return (
                  <article
                    key={t.slug}
                    className="rounded-2xl border border-[#E7E4DE] bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={t.logoImage || '/images/jamr-logo.jpg'}
                          alt={t.nameAr}
                          className="h-12 w-12 shrink-0 rounded-xl border border-[#ECEAE4] object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="m-0 truncate text-sm font-black text-[#141413]">
                              {t.nameAr}
                            </h3>
                            <span className="ltr-num rounded bg-[#F1EFEA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#625E58]">
                              /s/{t.slug}
                            </span>
                            {overrideCount > 0 && (
                              <span className="rounded-full bg-[#FEF7EC] px-2 py-0.5 text-[10px] font-extrabold text-[#B45309]">
                                🎁 +{overrideCount} استثناء
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#625E58]">
                            {t.orderCount} طلب · {formatIQD(t.revenue)} · {t.cityArea || 'بغداد'}
                          </div>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold',
                          ls === 'active' || ls === 'lifetime'
                            ? 'bg-[#EEFBF3] text-[#15803D]'
                            : ls === 'trial_active'
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : ls === 'expiring_soon'
                            ? 'bg-[#FEF7EC] text-[#B45309]'
                            : 'bg-[#FDF2F1] text-[#C8281D]'
                        )}
                      >
                        {t.lifecycle?.labelAr || 'فعّال'}
                      </span>
                    </div>

                    {/* Plan & Expiry Strip */}
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#FAF9F7] p-2.5 text-xs">
                      <div>
                        <div className="text-[10px] font-semibold text-[#8E8980]">الباقة</div>
                        {isOwner ? (
                          <select
                            value={t.plan}
                            onChange={(e) =>
                              handlePatchTenant(
                                t.slug,
                                { plan: e.target.value },
                                `تم تغيير باقة ${t.nameAr} إلى ${PLAN_LABELS[e.target.value]}`
                              )
                            }
                            className="mt-1 h-8 w-full rounded-lg border border-[#E7E4DE] bg-white px-2 text-xs font-bold outline-none"
                          >
                            <option value="dhiyafa">مَعزَب ضيافة</option>
                            <option value="azeema">مَعزَب عَزيمة</option>
                            <option value="diwan">دِيوان المَعزَب</option>
                            <option value="signature">مَعزَب خاص</option>
                          </select>
                        ) : (
                          <div className="mt-1.5 font-extrabold">{PLAN_LABELS[t.plan] || t.plan}</div>
                        )}
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-[#8E8980]">
                          الصلاحية ({t.isTrial ? 'تجريبي' : BILLING_LABELS[t.billingCycle] || t.billingCycle})
                        </div>
                        <div className="mt-1.5 font-bold text-[#141413]">
                          {!t.isTrial && t.billingCycle === 'lifetime'
                            ? 'تملّك دائم'
                            : formatDateShort(t.expiresAt)}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenTenantAdmin(t.slug)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#141413] px-2.5 text-[11px] font-extrabold text-[#F5A623]"
                        title="دخول فوري بدون PIN (وضع الدعم الفني)"
                      >
                        <Crown size={13} weight="fill" />
                        <span>إدارة مباشرة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenTenantStore(t.slug)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-white px-2.5 text-[11px] font-bold text-[#141413]"
                      >
                        <ArrowSquareOut size={13} weight="bold" />
                        <span>المنيو</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIntelTenant(t)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-[#FAF9F7] px-2.5 text-[11px] font-extrabold text-[#141413]"
                      >
                        <Target size={13} weight="bold" className="text-[#C8281D]" />
                        <span>رادار</span>
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => setPaymentModal({ open: true, tenant: t, receipt: null })}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#BBE9CB] bg-[#EEFBF3] px-2.5 text-[11px] font-extrabold text-[#15803D]"
                        >
                          <CurrencyDollar size={13} weight="bold" />
                          <span>تجديد وتحصيل</span>
                        </button>
                      )}

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => setOverrideTenant(t)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#F6D6A4] bg-[#FEF7EC] px-2 text-[11px] font-extrabold text-[#B45309]"
                          title="استثناءات وهدايا الميزات"
                        >
                          <Gift size={13} weight="fill" />
                          <span>ميزات</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setKitTenant(t)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-white px-2 text-[11px] font-bold text-[#625E58]"
                        title="كليشة التسليم وتعيين PIN"
                      >
                        <Key size={13} weight="bold" />
                        <span>تسليم / PIN</span>
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePatchTenant(
                              t.slug,
                              { status: t.status === 'active' ? 'suspended' : 'active' },
                              t.status === 'active' ? 'تم إيقاف المطعم' : 'تم تفعيل المطعم'
                            )
                          }
                          className="grid h-8 w-8 place-items-center rounded-lg border border-[#E7E4DE] bg-white text-[#625E58]"
                          title={t.status === 'active' ? 'إيقاف مؤقت' : 'تفعيل'}
                        >
                          {t.status === 'active' ? <PauseCircle size={15} /> : <PlayCircle size={15} />}
                        </button>
                      )}

                      {isOwner && (
                        <a
                          href={`/api/super/tenants/${t.slug}/export`}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-[#E7E4DE] bg-white text-[#625E58]"
                          title="تصدير نسخة احتياطية للمطعم"
                        >
                          <DownloadSimple size={14} />
                        </a>
                      )}

                      {isOwner && t.slug !== 'jamr' && t.slug !== 'forno' && t.slug !== 'crispy' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTenant(t.slug, t.nameAr)}
                          className="mr-auto grid h-8 w-8 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                          title="حذف المطعم"
                        >
                          <Trash size={15} />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: FINANCIAL LEDGER & POS HARDWARE INVENTORY (OWNER ONLY) ==================== */}
        {activeTab === 'ledger' && isOwner && (
          <div className="space-y-5">
            {/* Ledger Section */}
            <section className="rounded-2xl border border-[#E7E4DE] bg-white p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="m-0 text-sm font-black text-[#141413]">
                    سجل المدفوعات، عقود التملّك، والمصاريف ({billingLedger.length})
                  </h2>
                  <div className="text-[11px] text-[#625E58]">
                    كل عملية تحصيل تُصدر وصلاً رسمياً برقم تسلسلي وتحدّث أرباح MS Group تلقائياً
                  </div>
                </div>
                <Button
                  type="button"
                  variant="brand"
                  size="sm"
                  onClick={() => setPaymentModal({ open: true, tenant: null, receipt: null })}
                >
                  <Plus size={15} weight="bold" />
                  <span>تسجيل دفعة / عقد / مصروف</span>
                </Button>
              </div>

              {billingLedger.length === 0 ? (
                <div className="rounded-xl bg-[#FAF9F7] p-6 text-center text-xs text-[#8E8980]">
                  لا توجد دفعات مسجّلة بعد — اضغط «تسجيل دفعة» لتسجيل أول تحصيل وإصدار وصل رسمي.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-right text-xs">
                    <thead>
                      <tr className="border-b border-[#ECEAE4] text-[11px] text-[#8E8980]">
                        <th className="py-2 font-bold">الوصل</th>
                        <th className="py-2 font-bold">المطعم / البيان</th>
                        <th className="py-2 font-bold">النوع</th>
                        <th className="py-2 font-bold">الدفع</th>
                        <th className="py-2 font-bold">المبلغ</th>
                        <th className="py-2 font-bold">التاريخ</th>
                        <th className="py-2 font-bold">إجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFEA]">
                      {billingLedger.map((entry) => (
                        <tr key={entry.id} className="hover:bg-[#FAF9F7]">
                          <td className="ltr-num py-2.5 font-mono text-[11px] font-black text-[#141413]">
                            #{entry.receiptCode}
                          </td>
                          <td className="py-2.5">
                            <div className="font-extrabold text-[#141413]">{entry.tenantNameAr}</div>
                            {entry.notes && (
                              <div className="text-[10.5px] text-[#8E8980]">{entry.notes}</div>
                            )}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                                entry.type === 'expense'
                                  ? 'bg-[#FDF2F1] text-[#C8281D]'
                                  : entry.type === 'ownership'
                                  ? 'bg-[#141413] text-[#F5A623]'
                                  : 'bg-[#EEFBF3] text-[#15803D]'
                              )}
                            >
                              {entry.type === 'expense'
                                ? 'مصروف'
                                : entry.type === 'ownership'
                                ? 'تملّك خاص'
                                : entry.type === 'pos_sale'
                                ? 'بيع POS'
                                : 'اشتراك'}
                            </span>
                            {entry.posDeviceIncluded && (
                              <span className="mr-1 rounded-full bg-[#FEF7EC] px-1.5 py-0.5 text-[9.5px] font-bold text-[#B45309]">
                                +POS
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-[#625E58]">
                            {PAYMENT_METHOD_AR[entry.paymentMethod] || entry.paymentMethod}
                          </td>
                          <td
                            className={cn(
                              'tabular py-2.5 font-black',
                              entry.type === 'expense' ? 'text-[#C8281D]' : 'text-[#15803D]'
                            )}
                          >
                            {entry.type === 'expense' ? '-' : '+'}
                            {formatIQD(entry.amount)}
                          </td>
                          <td className="py-2.5 text-[11px] text-[#625E58]">
                            {formatDateShort(entry.createdAt)}
                          </td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setPaymentModal({ open: true, tenant: null, receipt: entry })}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-white px-2 text-[10.5px] font-bold"
                              >
                                <Receipt size={13} />
                                <span>وصل</span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm('حذف هذا القيد المالي؟')) return;
                                  await apiRequest(`/api/super/payments/${entry.id}`, { method: 'DELETE' });
                                  await loadOverview(true);
                                  toast.success('تم الحذف');
                                }}
                                className="grid h-7 w-7 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                              >
                                <Trash size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* POS Hardware Inventory Tracker */}
            <section className="rounded-2xl border border-[#E7E4DE] bg-white p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#141413] text-[#F5A623]">
                    <DeviceTabletSpeaker size={18} weight="fill" />
                  </span>
                  <div>
                    <h2 className="m-0 text-sm font-black text-[#141413]">
                      مخزون وتتبع أجهزة الكاشير (Maazab POS Hardware)
                    </h2>
                    <div className="text-[11px] text-[#625E58]">
                      بالمخزن: {financials?.posSummary?.inStockCount || 0} · هدية سنوي: {financials?.posSummary?.giftedCount || 0} · مباع مستقل: {financials?.posSummary?.soldCount || 0} · إجمالي الكلفة: {formatIQD(financials?.posSummary?.totalCost || 0)}
                    </div>
                  </div>
                </div>
              </div>

              <form onSubmit={handleAddPosDevice} className="mb-4 grid grid-cols-1 gap-2 rounded-xl bg-[#FAF9F7] p-3 sm:grid-cols-6">
                <input
                  placeholder="السيريال (POS-101)"
                  value={newPos.serial}
                  onChange={(e) => setNewPos({ ...newPos, serial: e.target.value })}
                  className="ltr-num h-9 rounded-lg border border-[#E7E4DE] bg-white px-2.5 font-mono text-xs"
                />
                <select
                  value={newPos.deliveryType}
                  onChange={(e) => setNewPos({ ...newPos, deliveryType: e.target.value })}
                  className="h-9 rounded-lg border border-[#E7E4DE] bg-white px-2 text-xs font-bold"
                >
                  <option value="in_stock">بالمخزن</option>
                  <option value="gifted_annual">هدية سنوي ديوان</option>
                  <option value="sold_standalone">بيع مستقل (250k)</option>
                  <option value="included_ownership">ضمن عقد تملّك</option>
                </select>
                <select
                  value={newPos.tenantSlug}
                  disabled={newPos.deliveryType === 'in_stock'}
                  onChange={(e) => setNewPos({ ...newPos, tenantSlug: e.target.value })}
                  className="h-9 rounded-lg border border-[#E7E4DE] bg-white px-2 text-xs font-bold disabled:opacity-45"
                >
                  <option value="">— المطعم المستلم —</option>
                  {tenants.map((t) => (
                    <option key={t.slug} value={t.slug}>{t.nameAr}</option>
                  ))}
                </select>
                <input
                  type="number"
                  step={5000}
                  placeholder="الكلفة عليك"
                  value={newPos.unitCost}
                  onChange={(e) => setNewPos({ ...newPos, unitCost: Number(e.target.value) || 0 })}
                  className="ltr-num h-9 rounded-lg border border-[#E7E4DE] bg-white px-2.5 font-mono text-xs font-bold"
                />
                <input
                  placeholder="ملاحظة / موديل"
                  value={newPos.notes}
                  onChange={(e) => setNewPos({ ...newPos, notes: e.target.value })}
                  className="h-9 rounded-lg border border-[#E7E4DE] bg-white px-2.5 text-xs"
                />
                <Button type="submit" variant="primary" size="sm" className="h-9">
                  + إضافة جهاز
                </Button>
              </form>

              {posDevices.length === 0 ? (
                <div className="text-center text-xs text-[#8E8980]">لا توجد أجهزة POS مسجّلة حالياً</div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {posDevices.map((dev) => (
                    <div
                      key={dev.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-[#ECEAE4] bg-[#FAF9F7] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="ltr-num font-mono font-black text-[#141413]">{dev.serial}</span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#625E58] ring-1 ring-[#E7E4DE]">
                            {POS_TYPE_LABELS[dev.deliveryType] || dev.deliveryType}
                          </span>
                        </div>
                        <div className="mt-1 font-bold text-[#141413]">{dev.tenantNameAr || 'بالمخزن'}</div>
                        <div className="mt-0.5 text-[10.5px] text-[#625E58]">
                          الكلفة: {formatIQD(dev.unitCost)} {dev.salePrice > 0 ? `· البيع: ${formatIQD(dev.salePrice)}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/super/pos-devices/${dev.id}`, { method: 'DELETE' });
                          await loadOverview(true);
                          toast.success('تم حذف الجهاز');
                        }}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                      >
                        <Trash size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== TAB 5: SALES CRM & LANDING PAGE LEADS ==================== */}
        {activeTab === 'crm' && canSales && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7E4DE] bg-white p-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'new', 'demo_sent', 'negotiating', 'won', 'archived'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLeadStatusFilter(st)}
                    className={cn(
                      'h-8 rounded-full px-3 text-xs font-extrabold',
                      leadStatusFilter === st
                        ? 'bg-[#141413] text-white'
                        : 'border border-[#E7E4DE] bg-[#FAF9F7] text-[#625E58]'
                    )}
                  >
                    {st === 'all' ? `الكل (${leads.length})` : LEAD_STATUS_META[st]?.label}
                  </button>
                ))}
              </div>
              <Button type="button" variant="brand" size="sm" onClick={() => setShowAddLead((v) => !v)}>
                <Plus size={15} weight="bold" />
                <span>{showAddLead ? 'إغلاق' : 'إضافة عميل محتمل'}</span>
              </Button>
            </div>

            {showAddLead && (
              <form
                onSubmit={handleAddLead}
                className="grid grid-cols-1 gap-2.5 rounded-2xl border border-[#141413] bg-white p-4 sm:grid-cols-3"
              >
                <input
                  required
                  placeholder="اسم المطعم"
                  value={newLead.restaurantName}
                  onChange={(e) => setNewLead({ ...newLead, restaurantName: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs"
                />
                <input
                  placeholder="اسم صاحب المطعم"
                  value={newLead.ownerName}
                  onChange={(e) => setNewLead({ ...newLead, ownerName: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs"
                />
                <input
                  required
                  placeholder="رقم الموبايل / واتساب (07...)"
                  value={newLead.phone}
                  onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                  className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs"
                />
                <input
                  placeholder="المنطقة (مثلاً المنصور)"
                  value={newLead.cityArea}
                  onChange={(e) => setNewLead({ ...newLead, cityArea: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs"
                />
                <select
                  value={newLead.niche}
                  onChange={(e) => setNewLead({ ...newLead, niche: e.target.value })}
                  className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold"
                >
                  <option value="burger">🍔 برجر وسماش</option>
                  <option value="shawarma">🌯 شاورما ومشاوي</option>
                  <option value="cafe">☕ كافيه وحلويات</option>
                  <option value="pizza">🍕 بيتزا ومعجنات</option>
                  <option value="general">🍽️ مطعم عام</option>
                </select>
                <Button type="submit" variant="primary" size="md" className="h-10">
                  حفظ في خط المبيعات
                </Button>
              </form>
            )}

            {filteredLeads.length === 0 ? (
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-8 text-center text-xs text-[#8E8980]">
                لا توجد طلبات اشتراك حالياً — أي صاحب مطعم يملأ فورم «جرّب النظام مجاناً» في صفحة الهبوط سيظهر هنا فوراً!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredLeads.map((lead) => {
                  const meta = LEAD_STATUS_META[lead.status] || LEAD_STATUS_META.new;
                  const pitchText = `مرحباً ${lead.ownerName || lead.restaurantName} 👋 معاك فريق مَعزَب (MS Group)، وصلنا طلبك لتجربة نظام المنيو والطلبات لمطعم "${lead.restaurantName}" — نقدر نجهزلك نسخة تجريبية حية باسم مطعمك خلال دقائق! 🔥`;
                  return (
                    <article
                      key={lead.id}
                      className="rounded-2xl border border-[#E7E4DE] bg-white p-4 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="m-0 text-sm font-black text-[#141413]">
                              {lead.restaurantName}
                            </h3>
                            <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-extrabold', meta.cls)}>
                              {meta.label}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-[#625E58]">
                            {lead.ownerName ? `${lead.ownerName} · ` : ''}
                            <span className="ltr-num font-mono font-bold text-[#141413]">{lead.phone}</span> · {lead.cityArea}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5 text-[10.5px] font-bold">
                            <span className="rounded-md bg-[#FAF9F7] px-2 py-0.5 text-[#141413]">
                              {NICHE_LABELS[lead.niche] || lead.niche}
                            </span>
                            <span className="rounded-md bg-[#FEF7EC] px-2 py-0.5 text-[#B45309]">
                              الباقة: {PLAN_LABELS[lead.desiredPlan] || lead.desiredPlan}
                            </span>
                            <span className="text-[#8E8980]">{formatTimeAgo(lead.createdAt)}</span>
                          </div>
                        </div>

                        <select
                          value={lead.status}
                          onChange={async (e) => {
                            await apiRequest(`/api/super/leads/${lead.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            await loadOverview(true);
                          }}
                          className="h-8 rounded-lg border border-[#E7E4DE] bg-[#FAF9F7] px-2 text-[11px] font-bold"
                        >
                          <option value="new">طلب جديد</option>
                          <option value="demo_sent">تم إرسال Demo</option>
                          <option value="negotiating">قيد المتابعة</option>
                          <option value="won">تم الاشتراك 🎉</option>
                          <option value="archived">مؤجّل</option>
                        </select>
                      </div>

                      {lead.notes && (
                        <div className="mt-2 rounded-xl bg-[#FAF9F7] px-3 py-2 text-[11px] text-[#625E58]">
                          {lead.notes}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#F1EFEA] pt-3">
                        {lead.convertedSlug ? (
                          <button
                            type="button"
                            onClick={() => onOpenTenantStore(lead.convertedSlug)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#15803D] px-3 text-[11px] font-extrabold text-white"
                          >
                            <ArrowSquareOut size={13} />
                            <span>فتح Demo (/s/{lead.convertedSlug})</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startDemoFromLead(lead)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#C8281D] px-3 text-[11px] font-extrabold text-white"
                          >
                            <Sparkle size={13} weight="fill" />
                            <span>⚡ حوّل إلى Demo تجريبي حي</span>
                          </button>
                        )}

                        <a
                          href={toWhatsappLink(lead.phone || '', pitchText)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#BBE9CB] bg-[#EEFBF3] px-2.5 text-[11px] font-bold text-[#15803D]"
                        >
                          <WhatsappLogo size={14} weight="fill" />
                          <span>مراسلة واتساب</span>
                        </a>

                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/super/leads/${lead.id}`, { method: 'DELETE' });
                            await loadOverview(true);
                            toast.success('تم الحذف');
                          }}
                          className="mr-auto grid h-8 w-8 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 6: PLANS, BROADCAST, STAFF RBAC, AUDIT & BACKUP ==================== */}
        {activeTab === 'system' && (
          <div className="space-y-5">
            {isOwner && (
              <>
                {/* 1. Broadcast Banner inside all Restaurant Admin Dashboards */}
                <section className="rounded-2xl border border-[#E7E4DE] bg-white p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FDF2F1] text-[#C8281D]">
                        <Megaphone size={17} weight="fill" />
                      </span>
                      <div>
                        <h3 className="m-0 text-sm font-black text-[#141413]">
                          تعميم وإشعارات داخل لوحات كاشير المطاعم (Broadcast Banner)
                        </h3>
                        <div className="text-[11px] text-[#625E58]">
                          يظهر أعلى لوحة `/admin` لأصحاب المطاعم — ممتاز لإعلان ميزة جديدة وتشجيع الترقية!
                        </div>
                      </div>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E7E4DE] bg-[#FAF9F7] px-3 py-1.5 text-xs font-extrabold">
                      <span>تفعيل الإشعار</span>
                      <input
                        type="checkbox"
                        checked={broadcastDraft.enabled}
                        onChange={(e) =>
                          setBroadcastDraft({ ...broadcastDraft, enabled: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#C8281D]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <input
                      placeholder="عنوان الإشعار (مثلاً: 🔥 أطلقنا ميزة اصنع برجرك بالصور!)"
                      value={broadcastDraft.titleAr}
                      onChange={(e) => setBroadcastDraft({ ...broadcastDraft, titleAr: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs sm:col-span-2"
                    />
                    <select
                      value={broadcastDraft.targetPlan}
                      onChange={(e) => setBroadcastDraft({ ...broadcastDraft, targetPlan: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold"
                    >
                      <option value="all">الجمهور: كل المطاعم</option>
                      <option value="dhiyafa">مشتركي ضيافة 25k فقط (للترقية)</option>
                      <option value="azeema">مشتركي عَزيمة 50k فقط</option>
                      <option value="diwan">مشتركي ديوان 100k فقط</option>
                    </select>
                    <input
                      placeholder="نص الرسالة التفصيلية..."
                      value={broadcastDraft.bodyAr}
                      onChange={(e) => setBroadcastDraft({ ...broadcastDraft, bodyAr: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs sm:col-span-2"
                    />
                    <input
                      placeholder="نص زر واتساب (اختياري، مثلاً: رقّي باقتك الآن)"
                      value={broadcastDraft.ctaLabelAr}
                      onChange={(e) => setBroadcastDraft({ ...broadcastDraft, ctaLabelAr: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs"
                    />
                  </div>
                  <div className="mt-3">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={savingPlatform}
                      onClick={() => handleSavePlatform(null, { broadcastBanner: broadcastDraft })}
                    >
                      <FloppyDisk size={15} weight="bold" />
                      <span>حفظ ونشر التعميم</span>
                    </Button>
                  </div>
                </section>

                {/* 2. Dynamic Plans Pricing Editor */}
                <section className="rounded-2xl border border-[#E7E4DE] bg-white p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="m-0 text-sm font-black text-[#141413]">
                        محرر أسعار وعروض الباقات المباشر (ينعكس فوراً على صفحة الهبوط /)
                      </h3>
                      <div className="text-[11px] text-[#625E58]">
                        عدّل الأسعار الشهرية والسنوية أو الشارات لأي عرض موسمي بدون تعديل الكود
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => handleSavePlans(true)}>
                        استعادة الافتراضي
                      </Button>
                      <Button
                        type="button"
                        variant="brand"
                        size="sm"
                        disabled={savingPlans}
                        onClick={() => handleSavePlans(false)}
                      >
                        <FloppyDisk size={15} weight="bold" />
                        <span>{savingPlans ? 'جاري الحفظ...' : 'حفظ الباقات'}</span>
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {plansDraft.map((pl, idx) => (
                      <div
                        key={pl.id}
                        className="space-y-2 rounded-xl border border-[#ECEAE4] bg-[#FAF9F7] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-sm text-[#141413]">{pl.nameAr}</strong>
                          <input
                            value={pl.badgeAr || ''}
                            onChange={(e) => {
                              const next = [...plansDraft];
                              next[idx] = { ...next[idx], badgeAr: e.target.value };
                              setPlansDraft(next);
                            }}
                            placeholder="الشارة"
                            className="h-7 w-28 rounded-lg border border-[#E7E4DE] bg-white px-2 text-center text-[11px] font-bold"
                          />
                        </div>
                        {!pl.oneTime && (
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="text-[10px] text-[#8E8980]">الشهري (د.ع)</label>
                              <input
                                type="number"
                                step={5000}
                                value={pl.monthlyPrice ?? 0}
                                onChange={(e) => {
                                  const next = [...plansDraft];
                                  next[idx] = { ...next[idx], monthlyPrice: Number(e.target.value) || 0 };
                                  setPlansDraft(next);
                                }}
                                className="ltr-num mt-0.5 h-8 w-full rounded-lg border border-[#E7E4DE] bg-white px-2 font-mono font-bold"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[#8E8980]">السنوي (د.ع)</label>
                              <input
                                type="number"
                                step={10000}
                                value={pl.annualPrice ?? 0}
                                onChange={(e) => {
                                  const next = [...plansDraft];
                                  next[idx] = { ...next[idx], annualPrice: Number(e.target.value) || 0 };
                                  setPlansDraft(next);
                                }}
                                className="ltr-num mt-0.5 h-8 w-full rounded-lg border border-[#E7E4DE] bg-white px-2 font-mono font-bold"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-[#8E8980]">التوفير السنوي</label>
                              <input
                                type="number"
                                step={5000}
                                value={pl.annualSavings ?? 0}
                                onChange={(e) => {
                                  const next = [...plansDraft];
                                  next[idx] = { ...next[idx], annualSavings: Number(e.target.value) || 0 };
                                  setPlansDraft(next);
                                }}
                                className="ltr-num mt-0.5 h-8 w-full rounded-lg border border-[#E7E4DE] bg-white px-2 font-mono font-bold"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {/* 3. MS Group Team RBAC Accounts */}
                <section className="rounded-2xl border border-[#E7E4DE] bg-white p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FAF9F7] text-[#141413] ring-1 ring-[#E7E4DE]">
                      <UsersThree size={17} weight="fill" />
                    </span>
                    <div>
                      <h3 className="m-0 text-sm font-black text-[#141413]">
                        حسابات وصلاحيات فريق عمل MS Group
                      </h3>
                      <div className="text-[11px] text-[#625E58]">
                        موظف المبيعات والدعم الفني لا يرى أرباحك الصافية ولا أرقام موبايلات الزبائن ولا يقدر يحذف مطعم!
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleAddStaff} className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
                    <input
                      required
                      placeholder="اسم الموظف (مثلاً أحمد مبيعات)"
                      value={newStaff.nameAr}
                      onChange={(e) => setNewStaff({ ...newStaff, nameAr: e.target.value })}
                      className="h-9 rounded-xl border border-[#E7E4DE] px-3 text-xs"
                    />
                    <input
                      required
                      placeholder="username (مثلاً ahmed)"
                      value={newStaff.username}
                      onChange={(e) =>
                        setNewStaff({
                          ...newStaff,
                          username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
                        })
                      }
                      className="ltr-num h-9 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs"
                    />
                    <select
                      value={newStaff.role}
                      onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
                      className="h-9 rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-xs font-bold"
                    >
                      <option value="sales">💼 مبيعات وتجهيز منيو</option>
                      <option value="support">🛠️ دعم فني فقط</option>
                      <option value="owner">👑 شريك مالك (صلاحية كاملة)</option>
                    </select>
                    <input
                      required
                      type="password"
                      placeholder="كلمة المرور (4 خانات+)"
                      value={newStaff.password}
                      onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                      className="ltr-num h-9 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs"
                    />
                    <Button type="submit" variant="primary" size="sm" className="h-9">
                      + إضافة عضو فريق
                    </Button>
                  </form>

                  <div className="space-y-2">
                    {staffAccounts.length === 0 ? (
                      <div className="rounded-xl bg-[#FAF9F7] p-3 text-center text-xs text-[#8E8980]">
                        لا يوجد موظفون مضافون حالياً — أنت تدير النظام بحساب المالك الرئيسي.
                      </div>
                    ) : (
                      staffAccounts.map((st) => (
                        <div
                          key={st.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECEAE4] bg-[#FAF9F7] px-3 py-2 text-xs"
                        >
                          <div>
                            <strong className="text-[#141413]">{st.nameAr}</strong>{' '}
                            <span className="ltr-num font-mono text-[#625E58]">@{st.username}</span>{' '}
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold ring-1 ring-[#E7E4DE]">
                              {ROLE_LABELS[st.role] || st.role}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/super/staff/${st.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ active: !st.active }),
                                });
                                await loadOverview(true);
                              }}
                              className={cn(
                                'h-7 rounded-lg px-2.5 text-[11px] font-bold',
                                st.active !== false
                                  ? 'bg-[#EEFBF3] text-[#15803D]'
                                  : 'bg-[#FDF2F1] text-[#C8281D]'
                              )}
                            >
                              {st.active !== false ? 'فعّال' : 'معطّل'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/super/staff/${st.id}`, { method: 'DELETE' });
                                await loadOverview(true);
                                toast.success('تم حذف الحساب');
                              }}
                              className="grid h-7 w-7 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                            >
                              <Trash size={13} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* 4. Platform Config, Grace Period & Full JSON Backup */}
                {platformDraft && (
                  <form
                    onSubmit={handleSavePlatform}
                    className="space-y-3 rounded-2xl border border-[#E7E4DE] bg-white p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-black text-[#141413]">
                        <CheckCircle size={17} weight="fill" className="text-[#15803D]" />
                        <span>إعدادات المنصة، فترة السماح، والنسخ الاحتياطي</span>
                      </div>
                      <a
                        href="/api/super/backup"
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 text-xs font-extrabold text-[#F5A623]"
                      >
                        <DownloadSimple size={15} weight="bold" />
                        <span>تحميل نسخة احتياطية كاملة (JSON Backup)</span>
                      </a>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">اسم المنصة (عربي)</label>
                        <input
                          value={platformDraft.nameAr || ''}
                          onChange={(e) => setPlatformDraft({ ...platformDraft, nameAr: e.target.value })}
                          className="h-10 w-full rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">الشركة الأم</label>
                        <input
                          value={platformDraft.parentBrand || ''}
                          onChange={(e) => setPlatformDraft({ ...platformDraft, parentBrand: e.target.value })}
                          className="h-10 w-full rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">واتساب المبيعات (دولي)</label>
                        <input
                          value={platformDraft.salesWhatsapp || ''}
                          onChange={(e) => setPlatformDraft({ ...platformDraft, salesWhatsapp: e.target.value })}
                          className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                          سعر بيع جهاز POS خارج السنوي (د.ع)
                        </label>
                        <input
                          type="number"
                          step={5000}
                          value={platformDraft.posHardwarePrice ?? 250000}
                          onChange={(e) =>
                            setPlatformDraft({ ...platformDraft, posHardwarePrice: Number(e.target.value) })
                          }
                          className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                          كلفة جهاز POS عليك (لحساب صافي الربح)
                        </label>
                        <input
                          type="number"
                          step={5000}
                          value={platformDraft.posHardwareCost ?? 150000}
                          onChange={(e) =>
                            setPlatformDraft({ ...platformDraft, posHardwareCost: Number(e.target.value) })
                          }
                          className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                          أيام فترة السماح للمشتركين المدفوعين
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={platformDraft.gracePeriodDays ?? 3}
                          onChange={(e) =>
                            setPlatformDraft({ ...platformDraft, gracePeriodDays: Number(e.target.value) })
                          }
                          className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                          مدة الـ Demo التجريبي الافتراضية (أيام)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={platformDraft.defaultTrialDays ?? 7}
                          onChange={(e) =>
                            setPlatformDraft({ ...platformDraft, defaultTrialDays: Number(e.target.value) })
                          }
                          className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                          تغيير كلمة مرور المالك الرئيسية
                        </label>
                        <input
                          type="password"
                          placeholder="اتركه فارغاً بدون تغيير"
                          value={newSuperPass}
                          onChange={(e) => setNewSuperPass(e.target.value)}
                          className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                        />
                      </div>
                    </div>

                    <Button type="submit" variant="primary" size="md" disabled={savingPlatform}>
                      <FloppyDisk size={16} weight="bold" />
                      <span>{savingPlatform ? 'جاري الحفظ...' : 'حفظ إعدادات المنصة'}</span>
                    </Button>
                  </form>
                )}
              </>
            )}

            {/* 5. Audit Log (Visible to all roles — financial rows auto-hidden for non-owners on server) */}
            <section className="rounded-2xl border border-[#E7E4DE] bg-white p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-black text-[#141413]">
                <WarningCircle size={17} weight="fill" className="text-[#B45309]" />
                <span>سجل الحركات والعمليات (Audit Log — آخر {auditLogs.length} حركة)</span>
              </div>
              {auditLogs.length === 0 ? (
                <div className="text-xs text-[#8E8980]">لا توجد حركات مسجّلة بعد</div>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF9F7] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <strong className="text-[#141413]">{log.actorName}</strong>
                        <span className="mx-1.5 text-[#8E8980]">·</span>
                        <span className="text-[#4B4640]">{log.summaryAr}</span>
                      </div>
                      <span className="shrink-0 text-[10.5px] text-[#8E8980]">
                        {formatTimeAgo(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* ==================== MODALS ==================== */}
      <TenantIntelModal
        open={Boolean(intelTenant)}
        onOpenChange={(v) => !v && setIntelTenant(null)}
        tenant={intelTenant}
        isOwner={isOwner}
        onOpenTenantAdmin={onOpenTenantAdmin}
      />

      {isOwner && (
        <PaymentRenewalModal
          open={paymentModal.open}
          onOpenChange={(v) => !v && setPaymentModal({ open: false, tenant: null, receipt: null })}
          tenants={tenants}
          plans={plans}
          platform={overview?.platform}
          initialTenant={paymentModal.tenant}
          initialReceipt={paymentModal.receipt}
          onSuccess={() => loadOverview(true)}
        />
      )}

      {isOwner && (
        <FeatureOverridesModal
          open={Boolean(overrideTenant)}
          onOpenChange={(v) => !v && setOverrideTenant(null)}
          tenant={overrideTenant}
          plans={plans}
          onSaved={() => loadOverview(true)}
        />
      )}

      <OnboardingKitModal
        open={Boolean(kitTenant)}
        onOpenChange={(v) => !v && setKitTenant(null)}
        tenant={kitTenant}
        platform={overview?.platform}
        onPinUpdated={() => loadOverview(true)}
      />
    </div>
  );
}

export default SuperAdminDashboard;
