import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowSquareOut,
  CheckCircle,
  Copy,
  Crown,
  FloppyDisk,
  Key,
  LockSimple,
  PauseCircle,
  PlayCircle,
  Plus,
  ShieldCheck,
  SignOut,
  Storefront,
  Trash,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from './ui/primitives';
import { cn } from '../lib/cn';
import {
  apiRequest,
  BILLING_LABELS,
  formatDateShort,
  formatIQD,
  PLAN_LABELS,
} from '../lib/api';

export function SuperAdminDashboard({ onGoLanding, onOpenTenantStore, onOpenTenantAdmin }) {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [overview, setOverview] = useState(null);
  const [platformDraft, setPlatformDraft] = useState(null);
  const [newSuperPass, setNewSuperPass] = useState('');
  const [savingPlatform, setSavingPlatform] = useState(false);

  const [creating, setCreating] = useState(false);
  const [newTenant, setNewTenant] = useState({
    slug: '',
    nameAr: '',
    nameEn: '',
    plan: 'dhiyafa',
    billingCycle: 'monthly',
    theme: 'clean',
    phonePrimary: '077',
    addressShort: 'بغداد',
    adminPin: '2026',
    customDomain: '',
  });

  const loadOverview = useCallback(async () => {
    const data = await apiRequest('/api/super/overview');
    setOverview(data);
    setPlatformDraft(data.platform);
  }, []);

  useEffect(() => {
    apiRequest('/api/super/session')
      .then(async (res) => {
        if (res.authenticated) {
          setAuthed(true);
          await loadOverview();
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [loadOverview]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      await apiRequest('/api/super/login', {
        method: 'POST',
        body: JSON.stringify({ password: passwordInput }),
      });
      setPasswordInput('');
      setAuthed(true);
      await loadOverview();
      toast.success('مرحباً بك في لوحة MS Group المركزية');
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
      const res = await apiRequest('/api/super/tenants', {
        method: 'POST',
        body: JSON.stringify(newTenant),
      });
      toast.success(`تم إنشاء مطعم "${res.tenant.nameAr}" بنجاح! (/s/${res.tenant.slug})`);
      setNewTenant({
        slug: '',
        nameAr: '',
        nameEn: '',
        plan: 'dhiyafa',
        billingCycle: 'monthly',
        theme: 'clean',
        phonePrimary: '077',
        addressShort: 'بغداد',
        adminPin: '2026',
        customDomain: '',
      });
      await loadOverview();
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
      await loadOverview();
      toast.success(successMsg || 'تم التحديث');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDeleteTenant(slug, nameAr) {
    if (!window.confirm(`حذف مطعم "${nameAr}" (${slug}) وجميع طلباته نهائياً؟`)) return;
    try {
      await apiRequest(`/api/super/tenants/${slug}`, { method: 'DELETE' });
      await loadOverview();
      toast.success('تم الحذف');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSavePlatform(e) {
    e.preventDefault();
    setSavingPlatform(true);
    try {
      const payload = { ...platformDraft };
      if (newSuperPass.trim().length >= 4) payload.newSuperPassword = newSuperPass.trim();
      await apiRequest('/api/super/platform', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setNewSuperPass('');
      await loadOverview();
      toast.success('تم حفظ إعدادات المنصة');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPlatform(false);
    }
  }

  if (checking) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#F6F5F3] text-sm font-semibold text-[#625E58]">
        جاري التحقق...
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#141413] px-4 text-white">
        <div className="w-full max-w-[400px] rounded-[26px] border border-white/12 bg-[#1D1C1A] p-6 shadow-2xl">
          <div className="text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#C8281D] text-white">
              <ShieldCheck size={28} weight="fill" />
            </div>
            <h1 className="mt-3 m-0 text-xl font-black">لوحة تحكم مَعزَب (Super Admin)</h1>
            <p className="mt-1 m-0 text-xs text-white/60">
              إدارة المطاعم والاشتراكات المركزية — MS Group
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <input
              type="password"
              required
              autoFocus
              placeholder="كلمة المرور الرئيسية"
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
              <span>{loggingIn ? 'جاري الدخول...' : 'دخول Super Admin'}</span>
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

  const totals = overview?.totals || {};
  const tenants = overview?.tenants || [];

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#F6F5F3] pb-14 text-[#141413]">
      <header className="sticky top-0 z-30 border-b border-[#E7E4DE] bg-[#141413] text-white">
        <div className="mx-auto flex h-14 max-w-[1040px] items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#C8281D] text-white">
              <Crown size={17} weight="fill" />
            </span>
            <div>
              <div className="text-sm font-black">
                {platformDraft?.nameAr || 'مَعزَب'} — Super Admin
              </div>
              <div className="text-[10.5px] text-white/65">
                {platformDraft?.parentBrand || 'MS Group'} · إدارة المطاعم والاشتراكات
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGoLanding}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/15"
            >
              <Storefront size={15} weight="bold" />
              <span>صفحة الباقات</span>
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
      </header>

      <main className="mx-auto max-w-[1040px] space-y-5 px-4 pt-5">
        {/* Platform KPIs */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
            <div className="text-[11px] font-semibold text-[#8E8980]">إجمالي المطاعم</div>
            <div className="tabular mt-1 text-2xl font-black text-[#141413]">
              {totals.totalTenants || 0}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
            <div className="text-[11px] font-semibold text-[#8E8980]">الاشتراكات النشطة</div>
            <div className="tabular mt-1 text-2xl font-black text-[#15803D]">
              {totals.activeTenants || 0}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
            <div className="text-[11px] font-semibold text-[#8E8980]">إجمالي طلبات المنصة</div>
            <div className="tabular mt-1 text-2xl font-black text-[#141413]">
              {totals.totalOrders || 0}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
            <div className="text-[11px] font-semibold text-[#8E8980]">إجمالي مبيعات المطاعم (GMV)</div>
            <div className="tabular mt-1 text-xl font-black text-[#C8281D]">
              {formatIQD(totals.totalRevenue || 0)}
            </div>
          </div>
        </section>

        {/* Create New Restaurant in 30 Seconds */}
        <section className="rounded-2xl border border-[#E7E4DE] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FDF2F1] text-[#C8281D]">
              <Plus size={18} weight="bold" />
            </span>
            <div>
              <h2 className="m-0 text-sm font-extrabold text-[#141413]">
                إضافة مطعم جديد بـ ٣٠ ثانية (Demo-First أو اشتراك جديد)
              </h2>
              <div className="text-[11px] text-[#8E8980]">
                يُنشئ رابط منيو حي فوراً (/s/slug) مع لوحة إدارة مقفولة برمز PIN
              </div>
            </div>
          </div>

          <form onSubmit={handleCreateTenant} className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
              placeholder="اسم المطعم بالعربي (مثلاً بنك بركر)"
              value={newTenant.nameAr}
              onChange={(e) => setNewTenant({ ...newTenant, nameAr: e.target.value })}
              className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none focus:border-[#141413]"
            />
            <input
              placeholder="الاسم بالإنجليزي (Pink Burger)"
              value={newTenant.nameEn}
              onChange={(e) => setNewTenant({ ...newTenant, nameEn: e.target.value })}
              className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none focus:border-[#141413]"
            />

            <select
              value={newTenant.plan}
              onChange={(e) =>
                setNewTenant({
                  ...newTenant,
                  plan: e.target.value,
                  billingCycle: e.target.value === 'signature' ? 'lifetime' : newTenant.billingCycle,
                })
              }
              className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none"
            >
              <option value="dhiyafa">مَعزَب ضيافة (25,000 د.ع)</option>
              <option value="azeema">مَعزَب عَزيمة (50,000 د.ع)</option>
              <option value="diwan">دِيوان المَعزَب (100,000 د.ع)</option>
              <option value="signature">مَعزَب خاص (تملّك دائم)</option>
            </select>

            <select
              value={newTenant.billingCycle}
              disabled={newTenant.plan === 'signature'}
              onChange={(e) => setNewTenant({ ...newTenant, billingCycle: e.target.value })}
              className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none disabled:opacity-50"
            >
              <option value="monthly">اشتراك شهري (30 يوم)</option>
              <option value="annual">اشتراك سنوي (365 يوم)</option>
              <option value="lifetime">تملّك دائم (بدون انتهاء)</option>
            </select>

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

            <input
              placeholder="رقم موبايل المطعم"
              value={newTenant.phonePrimary}
              onChange={(e) => setNewTenant({ ...newTenant, phonePrimary: e.target.value })}
              className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
            />
            <input
              placeholder="PIN لوحة الإدارة (مثلاً 2026)"
              value={newTenant.adminPin}
              onChange={(e) => setNewTenant({ ...newTenant, adminPin: e.target.value })}
              className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
            />
            <Button type="submit" variant="brand" size="md" className="h-10" disabled={creating}>
              <Plus size={15} weight="bold" />
              <span>{creating ? 'جاري الإنشاء...' : 'إنشاء وتفعيل المطعم فوراً'}</span>
            </Button>
          </form>
        </section>

        {/* Tenants List */}
        <section className="space-y-3">
          <h2 className="m-0 text-sm font-extrabold text-[#141413]">
            المطاعم المسجّلة ({tenants.length})
          </h2>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {tenants.map((t) => {
              const storeUrl = `${window.location.origin}/s/${t.slug}`;
              return (
                <article
                  key={t.slug}
                  className="rounded-2xl border border-[#E7E4DE] bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={t.logoImage || '/images/jamr-logo.jpg'}
                        alt={t.nameAr}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#ECEAE4] object-cover"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="m-0 truncate text-sm font-extrabold text-[#141413]">
                            {t.nameAr}
                          </h3>
                          <span className="ltr-num rounded bg-[#F1EFEA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#625E58]">
                            /s/{t.slug}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#625E58]">
                          {t.orderCount} طلب · {formatIQD(t.revenue)}
                        </div>
                      </div>
                    </div>

                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold',
                        t.status === 'active' && !t.isExpired
                          ? 'bg-[#EEFBF3] text-[#15803D]'
                          : 'bg-[#FDF2F1] text-[#C8281D]'
                      )}
                    >
                      {t.status === 'suspended' ? 'موقوف' : t.isExpired ? 'منتهي' : 'فعّال'}
                    </span>
                  </div>

                  {/* Plan & Expiry Controls */}
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#FAF9F7] p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] font-semibold text-[#8E8980]">الباقة</div>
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
                        <option value="dhiyafa">مَعزَب ضيافة (25k)</option>
                        <option value="azeema">مَعزَب عَزيمة (50k)</option>
                        <option value="diwan">دِيوان المَعزَب (100k)</option>
                        <option value="signature">مَعزَب خاص (تملّك)</option>
                      </select>
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold text-[#8E8980]">
                        الصلاحية ({BILLING_LABELS[t.billingCycle] || t.billingCycle})
                      </div>
                      <div className="mt-2 font-bold text-[#141413]">
                        {t.billingCycle === 'lifetime' ? 'دائم للأبد' : formatDateShort(t.expiresAt)}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenTenantStore(t.slug)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#141413] px-2.5 text-[11px] font-bold text-white"
                    >
                      <ArrowSquareOut size={13} weight="bold" />
                      <span>المنيو</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenTenantAdmin(t.slug)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-white px-2.5 text-[11px] font-bold text-[#141413]"
                    >
                      <span>الإدارة</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(storeUrl);
                        toast.success(`تم نسخ ${storeUrl}`);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-white px-2 text-[11px] font-bold text-[#625E58]"
                    >
                      <Copy size={13} />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handlePatchTenant(t.slug, { extendDays: 30 }, `تم تمديد ${t.nameAr} شهراً`)
                      }
                      className="inline-flex h-8 items-center rounded-lg border border-[#BBE9CB] bg-[#EEFBF3] px-2 text-[11px] font-bold text-[#15803D]"
                    >
                      +شهر
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handlePatchTenant(t.slug, { extendDays: 365 }, `تم تمديد ${t.nameAr} سنة`)
                      }
                      className="inline-flex h-8 items-center rounded-lg border border-[#BBE9CB] bg-[#EEFBF3] px-2 text-[11px] font-bold text-[#15803D]"
                    >
                      +سنة
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handlePatchTenant(
                          t.slug,
                          { status: t.status === 'active' ? 'suspended' : 'active' },
                          t.status === 'active' ? 'تم إيقاف المطعم' : 'تم تفعيل المطعم'
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E7E4DE] bg-white px-2 text-[11px] font-bold text-[#625E58]"
                      title={t.status === 'active' ? 'إيقاف مؤقت' : 'تفعيل'}
                    >
                      {t.status === 'active' ? <PauseCircle size={15} /> : <PlayCircle size={15} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const pin = window.prompt(`أدخل رمز PIN جديد لمطعم ${t.nameAr} (4 خانات+):`);
                        if (pin && pin.trim().length >= 4) {
                          handlePatchTenant(t.slug, { resetAdminPin: pin.trim() }, 'تم تحديث رمز الـ PIN');
                        }
                      }}
                      className="inline-flex h-8 items-center rounded-lg border border-[#E7E4DE] bg-white px-2 text-[#625E58]"
                      title="إعادة تعيين PIN"
                    >
                      <Key size={14} />
                    </button>

                    {t.slug !== 'jamr' && (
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
        </section>

        {/* Platform Branding & Sales Settings */}
        {platformDraft && (
          <form
            onSubmit={handleSavePlatform}
            className="space-y-3 rounded-2xl border border-[#E7E4DE] bg-white p-5"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#141413]">
              <CheckCircle size={17} weight="fill" className="text-[#15803D]" />
              <span>إعدادات منصة مَعزَب وأرقام المبيعات</span>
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
                <label className="mb-1 block text-xs font-semibold text-[#625E58]">اسم المنصة (إنجليزي)</label>
                <input
                  value={platformDraft.nameEn || ''}
                  onChange={(e) => setPlatformDraft({ ...platformDraft, nameEn: e.target.value })}
                  className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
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
                  سعر جهاز الكاشير POS خارج السنوي (د.ع)
                </label>
                <input
                  type="number"
                  step={5000}
                  value={platformDraft.posHardwarePrice || 250000}
                  onChange={(e) =>
                    setPlatformDraft({ ...platformDraft, posHardwarePrice: Number(e.target.value) })
                  }
                  className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                  تغيير كلمة مرور Super Admin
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
      </main>
    </div>
  );
}
