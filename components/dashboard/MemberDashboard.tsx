'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Wrench,
  UserRound,
  CreditCard,
  Sliders,
  Search,
  Star,
  Crown,
  CheckCircle2,
  Lock,
  Sparkles,
  ArrowRight,
  Zap,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Layers,
  Mail,
  KeyRound,
  Shield,
  LogOut,
  Check,
  Trash2,
  Moon,
  Sun,
  Monitor,
  AlertCircle,
  HelpCircle,
  Boxes,
  FileText,
  BadgeCheck,
  Pencil,
  Eye,
  EyeOff,
  Loader2,
  ChevronLeft,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ArrowLeft,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { LogoutButton } from '@/components/site/LogoutButton';
import { UpgradeAction } from '@/components/site/PricingCards';
import { ToolEngine } from '@/components/tools/ToolEngine';
import type { ToolDefinition } from '@/types/tool';
import { PROVIDER_LABEL, type Plan } from '@/lib/account';
import type { PlanSettings } from '@/lib/site-config';
import { cn, getInitials } from '@/lib/utils';

export type DashboardTab = 'overview' | 'tools' | 'account' | 'billing' | 'settings';

export interface SerializedUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  plan: Plan;
  createdAt: string;
  methods: string[];
}

export interface ToolItem {
  id: string;
  name: string;
  slug: string;
  shortDesc: string;
  categoryName?: string;
  categorySlug?: string;
  group?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  toolCount: number;
}

interface MemberDashboardProps {
  user: SerializedUser;
  plans: PlanSettings;
  featuredTools: ToolItem[];
  categories: CategoryItem[];
  allTools: ToolItem[];
  initialTab?: DashboardTab;
  initialToolSlug?: string | null;
  initialTool?: ToolDefinition | null;
  isAdminPreview?: boolean;
}

export function MemberDashboard({
  user,
  plans,
  featuredTools,
  categories,
  allTools,
  initialTab = 'overview',
  initialToolSlug = null,
  initialTool = null,
  isAdminPreview = false,
}: MemberDashboardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = (searchParams.get('tab') as DashboardTab) || initialTab;
  const requestedTool = searchParams.get('tool') || initialToolSlug;

  const [activeTab, setActiveTab] = useState<DashboardTab>(requestedTab);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [activeToolSlug, setActiveToolSlug] = useState<string | null>(requestedTool);
  const [toolCache, setToolCache] = useState<Record<string, ToolDefinition>>(() => {
    const initial: Record<string, ToolDefinition> = {};
    if (initialTool && initialTool.slug) {
      initial[initialTool.slug] = initialTool;
    }
    return initial;
  });
  const [toolLoading, setToolLoading] = useState<boolean>(false);
  const [toolError, setToolError] = useState<string | null>(null);

  const [toolSearch, setToolSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [cacheCleared, setCacheCleared] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState<boolean>(requestedTab === 'tools');

  // Name editing state
  const [displayName, setDisplayName] = useState<string>(user.name || '');
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState<string>(user.name || '');
  const [nameSaving, setNameSaving] = useState(false);
  const [nameStatus, setNameStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Password change state
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    window.location.href = '/login';
  };

  const { theme, setTheme } = useTheme();

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameStatus(null);
    if (!nameInput.trim()) {
      return setNameStatus({ type: 'error', message: 'Name cannot be empty.' });
    }
    setNameSaving(true);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_name', name: nameInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDisplayName(data.name || nameInput.trim());
        setIsEditingName(false);
        setNameStatus({ type: 'success', message: 'Your profile name has been updated successfully!' });
        setTimeout(() => setNameStatus(null), 4000);
      } else {
        setNameStatus({ type: 'error', message: data.error || 'Failed to update name.' });
      }
    } catch {
      setNameStatus({ type: 'error', message: 'Network error. Please try again.' });
    }
    setNameSaving(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);

    if (!currentPassword) {
      return setPasswordStatus({ type: 'error', message: 'Please enter your current password.' });
    }
    if (newPassword.length < 8) {
      return setPasswordStatus({ type: 'error', message: 'New password must be at least 8 characters long.' });
    }
    if (!(/[a-z]/i.test(newPassword) && /\d/.test(newPassword))) {
      return setPasswordStatus({
        type: 'error',
        message: 'New password must contain at least one letter and one number.',
      });
    }
    if (newPassword !== confirmPassword) {
      return setPasswordStatus({ type: 'error', message: 'New passwords do not match.' });
    }

    setPasswordSaving(true);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password',
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPasswordStatus({ type: 'success', message: 'Your password has been changed successfully!' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setIsChangingPassword(false);
        setTimeout(() => setPasswordStatus(null), 5000);
      } else {
        setPasswordStatus({ type: 'error', message: data.error || 'Failed to change password.' });
      }
    } catch {
      setPasswordStatus({ type: 'error', message: 'Network error. Please check your connection and try again.' });
    }
    setPasswordSaving(false);
  };

  const currentTool = activeToolSlug ? toolCache[activeToolSlug] || null : null;

  const handleOpenTool = async (slug: string) => {
    setActiveToolSlug(slug);
    setActiveTab('tools');
    setToolsMenuOpen(true);
    setToolError(null);

    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'tools');
    url.searchParams.set('tool', slug);
    window.history.pushState({}, '', url.toString());

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (toolCache[slug]) return;

    setToolLoading(true);
    try {
      const res = await fetch(`/api/tools/${slug}`);
      if (!res.ok) {
        throw new Error('Tool not found or failed to load');
      }
      const data: ToolDefinition = await res.json();
      setToolCache((prev) => ({ ...prev, [slug]: data }));
    } catch (err: any) {
      setToolError(err?.message || 'Failed to load tool details.');
    } finally {
      setToolLoading(false);
    }
  };

  const handleCloseTool = () => {
    setActiveToolSlug(null);
    setToolError(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('tool');
    window.history.pushState({}, '', url.toString());
  };

  // Sync tab, category & tool with URL parameters
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab') as DashboardTab;
    const toolFromUrl = searchParams.get('tool');
    const categoryFromUrl = searchParams.get('category');

    if (tabFromUrl && ['overview', 'tools', 'account', 'billing', 'settings'].includes(tabFromUrl)) {
      setActiveTab(tabFromUrl);
    }
    if (categoryFromUrl) {
      setSelectedCategory(categoryFromUrl);
      setToolsMenuOpen(true);
    }
    if (toolFromUrl) {
      if (toolFromUrl !== activeToolSlug) {
        handleOpenTool(toolFromUrl);
      }
    } else if (activeToolSlug && !toolFromUrl) {
      setActiveToolSlug(null);
    }
  }, [searchParams]);

  useEffect(() => {
    if (requestedTool && !toolCache[requestedTool]) {
      handleOpenTool(requestedTool);
    }
  }, []);

  const switchTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    if (tab === 'tools') {
      setToolsMenuOpen(true);
    } else {
      setActiveToolSlug(null);
    }
    const url = new URL(window.location.href);
    if (tab === 'overview') {
      url.searchParams.delete('tab');
      url.searchParams.delete('tool');
      url.searchParams.delete('category');
    } else {
      url.searchParams.set('tab', tab);
      if (tab !== 'tools') {
        url.searchParams.delete('tool');
        url.searchParams.delete('category');
      }
    }
    window.history.pushState({}, '', url.toString());
  };

  const handleSelectCategory = (catSlug: string) => {
    setSelectedCategory(catSlug);
    setActiveToolSlug(null);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'tools');
    if (catSlug === 'all') {
      url.searchParams.delete('category');
    } else {
      url.searchParams.set('category', catSlug);
    }
    url.searchParams.delete('tool');
    window.history.pushState({}, '', url.toString());
  };

  const display = displayName.trim() || user.name || user.email.split('@')[0];
  const isPaid = user.plan === 'paid';

  // Filter and relevance-rank tools for the "All Tools" tab
  const filteredTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    const cat = selectedCategory;

    const matched = allTools.filter((t) => {
      const matchCat =
        cat === 'all' ||
        t.categorySlug === cat ||
        t.categoryName?.toLowerCase() === cat.toLowerCase();
      if (!matchCat) return false;

      if (!q) return true;
      const name = t.name.toLowerCase();
      const desc = t.shortDesc?.toLowerCase() || '';
      const cName = t.categoryName?.toLowerCase() || '';
      return name.includes(q) || desc.includes(q) || cName.includes(q);
    });

    if (!q) return matched;

    // Relevance scoring: exact & prefix name matches rank above description matches
    return matched.slice().sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();

      // 1. Exact name match
      const aExact = aName === q ? 100 : 0;
      const bExact = bName === q ? 100 : 0;
      if (aExact !== bExact) return bExact - aExact;

      // 2. Name starts with query
      const aStarts = aName.startsWith(q) ? 60 : 0;
      const bStarts = bName.startsWith(q) ? 60 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;

      // 3. Name contains query as a distinct word or substring
      const aWordMatch = new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(aName) ? 40 : aName.includes(q) ? 25 : 0;
      const bWordMatch = new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(bName) ? 40 : bName.includes(q) ? 25 : 0;
      if (aWordMatch !== bWordMatch) return bWordMatch - aWordMatch;

      // 4. Fallback alphabetical
      return aName.localeCompare(bName);
    });
  }, [allTools, toolSearch, selectedCategory]);

  const clearBrowserCache = () => {
    try {
      localStorage.removeItem('alltools:recent');
      localStorage.removeItem('alltools:favourites');
      setCacheCleared(true);
      setTimeout(() => setCacheCleared(false), 3000);
    } catch {
      // ignore
    }
  };

  const navItems = [
    {
      id: 'overview' as DashboardTab,
      label: 'Overview',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'tools' as DashboardTab,
      label: 'All Tools',
      icon: Boxes,
      badge: `${allTools.length}`,
    },
    {
      id: 'account' as DashboardTab,
      label: 'My Account',
      icon: UserRound,
      badge: null,
    },
    {
      id: 'billing' as DashboardTab,
      label: 'Billing',
      icon: CreditCard,
      badge: isPaid ? 'Pro' : 'Free',
    },
    {
      id: 'settings' as DashboardTab,
      label: 'Settings',
      icon: Sliders,
      badge: null,
    },
  ];

  return (
    <div className={cn('container mx-auto px-4 sm:px-6 py-6 sm:py-8 transition-all duration-300', sidebarCollapsed ? 'max-w-[1560px]' : 'max-w-7xl')}>
      {/* Admin preview banner if applicable */}
      {isAdminPreview && (
        <div className="mb-6 rounded-2xl bg-[#864FFE]/10 border border-[#864FFE]/20 p-3 sm:p-4 text-center text-xs sm:text-sm font-medium text-[#864FFE] flex items-center justify-center gap-2">
          <span>You are viewing the Member Portal in preview mode.</span>
          <Link href="/admin/dashboard" className="font-bold underline hover:text-[#723be8]">
            Switch back to Admin Dashboard →
          </Link>
        </div>
      )}

      {/* Main Grid: Sidebar + Active Section */}
      <div className={cn(
        'grid items-start transition-all duration-300',
        sidebarCollapsed ? 'grid-cols-1 lg:grid-cols-[72px_1fr] gap-5' : 'grid-cols-1 lg:grid-cols-[255px_1fr] gap-8'
      )}>
        {/* ========================================================================= */}
        {/* SIDEBAR NAVIGATION (Desktop: persistent sidebar; Mobile: top pill bar) */}
        {/* ========================================================================= */}
        <aside className={cn('hidden lg:block space-y-4 lg:sticky lg:top-24 transition-all duration-300', sidebarCollapsed ? 'w-full lg:w-[72px]' : 'w-full')}>
          {/* User Profile Summary Card */}
          {!sidebarCollapsed ? (
            <div className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-xs relative">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-tr from-[#864FFE] to-[#A87FFB] text-base font-extrabold text-white shadow-xs">
                    {getInitials(display).slice(0, 2)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-foreground truncate">{display}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                </div>

                {/* Sidebar Collapse Toggle [ < ] */}
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(true)}
                  className="hidden lg:flex p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer shrink-0"
                  title="Collapse sidebar to icon rail [ < ]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3.5 pt-3 border-t border-border/60 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Plan</span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full',
                    isPaid
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-primary/10 text-primary'
                  )}
                >
                  {isPaid ? <Crown className="h-3 w-3" /> : <Star className="h-3 w-3" />}
                  {isPaid ? plans.paidName || 'Pro' : plans.freeName || 'Free'}
                </span>
              </div>
            </div>
          ) : (
            /* Collapsed Profile Card with Expand Toggle [ > ] */
            <div className="rounded-2xl border border-border/70 bg-card p-2.5 shadow-xs flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                className="hidden lg:flex p-1.5 rounded-lg text-muted-foreground hover:text-[#864FFE] hover:bg-[#864FFE]/10 transition-colors cursor-pointer"
                title="Expand sidebar [ > ]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-tr from-[#864FFE] to-[#A87FFB] text-base font-extrabold text-white shadow-xs cursor-default"
                title={`${display} (${user.email})`}
              >
                {getInitials(display).slice(0, 2)}
              </span>
            </div>
          )}

          {/* Navigation Menu */}
          {!sidebarCollapsed ? (
            <nav className="rounded-2xl border border-border/70 bg-card p-2 sm:p-2.5 shadow-xs" aria-label="Dashboard Sidebar">
              <div className="px-3 pt-2 pb-1.5 flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                  Dashboard Menu
                </p>
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(true)}
                  className="hidden lg:flex text-muted-foreground hover:text-foreground text-[10px] font-semibold items-center gap-1 opacity-70 hover:opacity-100 cursor-pointer"
                  title="Collapse sidebar [ < ]"
                  aria-label="Collapse sidebar to icon rail"
                >
                  <span>Hide</span>
                  <PanelLeftClose className="h-3 w-3" />
                </button>
              </div>
              <ul className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  if (item.id === 'tools') {
                    return (
                      <li key={item.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (activeTab !== 'tools') {
                              switchTab('tools');
                              setToolsMenuOpen(true);
                            } else {
                              setToolsMenuOpen(!toolsMenuOpen);
                            }
                          }}
                          aria-expanded={toolsMenuOpen}
                          aria-controls="tools-category-dropdown"
                          className={cn(
                            'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer',
                            isActive
                              ? 'bg-[#864FFE] text-white shadow-xs'
                              : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <Icon className={cn('h-4 w-4', isActive ? 'text-white' : 'text-muted-foreground')} />
                            <span>{item.label}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {item.badge && (
                              <span
                                className={cn(
                                  'text-[10px] px-1.5 py-0.5 rounded-md font-bold',
                                  isActive ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
                                )}
                              >
                                {item.badge}
                              </span>
                            )}
                            <ChevronDown
                              className={cn(
                                'h-3.5 w-3.5 transition-transform duration-200',
                                toolsMenuOpen ? 'rotate-180 text-current' : 'opacity-70'
                              )}
                            />
                          </div>
                        </button>

                        {/* Expandable Categories List in Sidebar */}
                        {toolsMenuOpen && (
                          <div id="tools-category-dropdown" className="pl-3 pr-1 py-1 space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-200 border-l-2 border-[#864FFE]/25 ml-4.5 my-1">
                            <button
                              type="button"
                              onClick={() => {
                                switchTab('tools');
                                handleSelectCategory('all');
                              }}
                              className={cn(
                                'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left',
                                activeTab === 'tools' && selectedCategory === 'all' && !activeToolSlug
                                  ? 'bg-[#864FFE]/15 text-[#864FFE] font-bold'
                                  : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                              )}
                            >
                              <span>All Categories</span>
                              <span className="text-[10px] text-muted-foreground/70">{allTools.length}</span>
                            </button>

                            {categories.map((cat) => {
                              const isCatActive = activeTab === 'tools' && selectedCategory === cat.slug && !activeToolSlug;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => {
                                    switchTab('tools');
                                    handleSelectCategory(cat.slug);
                                  }}
                                  className={cn(
                                    'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left',
                                    isCatActive
                                      ? 'bg-[#864FFE]/15 text-[#864FFE] font-bold'
                                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
                                  )}
                                >
                                  <span className="truncate pr-1">{cat.name}</span>
                                  <span
                                    className={cn(
                                      'text-[10px] px-1.5 py-0.2 rounded-full font-semibold shrink-0',
                                      isCatActive ? 'bg-[#864FFE]/20 text-[#864FFE]' : 'text-muted-foreground/70'
                                    )}
                                  >
                                    {cat.toolCount}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  }

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => switchTab(item.id)}
                        className={cn(
                          'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer',
                          isActive
                            ? 'bg-[#864FFE] text-white shadow-xs'
                            : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={cn('h-4 w-4', isActive ? 'text-white' : 'text-muted-foreground')} />
                          <span>{item.label}</span>
                        </div>
                        {item.badge && (
                          <span
                            className={cn(
                              'text-[10px] px-1.5 py-0.5 rounded-md font-bold',
                              isActive ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 pt-3 border-t border-border/60 px-1 space-y-1">
                <Link
                  href="/tools"
                  className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-[#864FFE] transition-colors rounded-lg hover:bg-muted/50"
                >
                  <span className="flex items-center gap-2">
                    <Wrench className="h-3.5 w-3.5" /> Browse Catalog
                  </span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <span className="flex items-center gap-2">
                    {isLoggingOut ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                    <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
                  </span>
                </button>
              </div>
            </nav>
          ) : (
            /* Collapsed Nav Rail */
            <nav className="rounded-2xl border border-border/70 bg-card p-2 shadow-xs flex flex-col items-center space-y-2" aria-label="Dashboard Sidebar Mini">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    title={item.label}
                    className={cn(
                      'h-11 w-11 flex items-center justify-center rounded-xl transition-all cursor-pointer relative group',
                      isActive
                        ? 'bg-[#864FFE] text-white shadow-xs'
                        : 'text-foreground/80 hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    {/* Tooltip on hover */}
                    <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs font-semibold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
                      {item.label} {item.badge ? `(${item.badge})` : ''}
                    </div>
                  </button>
                );
              })}

              <div className="w-8 border-t border-border/60 my-1" />

              <Link
                href="/tools"
                title="Browse Full Catalog"
                className="h-11 w-11 flex items-center justify-center rounded-xl text-muted-foreground hover:text-[#864FFE] hover:bg-muted/70 transition-colors relative group"
              >
                <Wrench className="h-4 w-4" />
                <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs font-semibold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
                  Browse Catalog
                </div>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                title="Log out"
                className="h-11 w-11 flex items-center justify-center rounded-xl text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors relative group cursor-pointer disabled:opacity-60"
              >
                {isLoggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin text-rose-600" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-xs font-semibold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
                  Log out
                </div>
              </button>
            </nav>
          )}

          {/* Quick Help / Info Card (hidden when collapsed) */}
          {!sidebarCollapsed && (
            <div className="rounded-2xl border border-border/70 bg-muted/40 p-4 text-xs text-muted-foreground hidden lg:block">
              <p className="font-semibold text-foreground flex items-center gap-1.5 mb-1">
                <Shield className="h-3.5 w-3.5 text-[#864FFE]" /> 100% Client-Side
              </p>
              <p className="leading-relaxed">All calculators, conversions, and compression happen entirely on your computer.</p>
            </div>
          )}
        </aside>

        {/* ========================================================================= */}
        {/* MAIN CONTENT AREA */}
        {/* ========================================================================= */}
        <main className="min-w-0">
          {/* Mobile Tab Pills Bar (visible on < lg) */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-4 mb-4 scrollbar-none">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={cn(
                    'flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-semibold transition-all shrink-0',
                    isActive
                      ? 'bg-[#864FFE] text-white shadow-xs'
                      : 'border border-border/70 bg-card text-foreground hover:bg-muted'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <Link
              href="/tools"
              className="flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-semibold border border-border/70 bg-card text-foreground hover:text-[#864FFE] shrink-0"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Browse Catalog</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-semibold border border-border/70 bg-card text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isLoggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>Log out</span>
            </button>
          </div>

          {/* ===================================================================== */}
          {/* TAB 1: OVERVIEW (THE ORIGINAL DASHBOARD KEPT AS IS) */}
          {/* ===================================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-8 animate-in fade-in duration-200">
              {/* Welcome Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-border/80">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Member Portal</span>
                    <span className="text-muted-foreground/40">·</span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full',
                        isPaid
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-primary/10 text-primary'
                      )}
                    >
                      {isPaid ? <Crown className="h-3 w-3" /> : <Star className="h-3 w-3" />}
                      {isPaid ? plans.paidName || 'Pro Member' : plans.freeName || 'Free Tier'}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                    Welcome back, <span className="text-[#864FFE]">{display}</span>
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Instant in-browser utilities. 100% private, zero uploads, zero tracking.
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => switchTab('tools')}
                    className="inline-flex items-center gap-2 rounded-full bg-[#864FFE] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#723be8] transition-all hover:shadow-[0_4px_16px_rgba(134,79,254,0.35)]"
                  >
                    <Boxes className="h-4 w-4" />
                    <span>Browse 449+ Tools</span>
                  </button>
                  <LogoutButton />
                </div>
              </div>

              {/* Stats Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                <div className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Plan Status</span>
                    <span className={cn('p-1.5 rounded-lg', isPaid ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-600' : 'bg-primary/10 text-primary')}>
                      {isPaid ? <Crown className="h-4 w-4" /> : <Star className="h-4 w-4" />}
                    </span>
                  </div>
                  <p className="mt-2 text-xl sm:text-2xl font-bold">{isPaid ? 'Pro Plan' : 'Free Plan'}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{isPaid ? 'Active subscription' : 'Upgrade available'}</p>
                </div>

                <div className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Catalog Access</span>
                    <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2 text-xl sm:text-2xl font-bold">449 Tools</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Unlimited daily runs</p>
                </div>

                <div className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Privacy Engine</span>
                    <span className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600">
                      <Lock className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2 text-xl sm:text-2xl font-bold">Client-Side</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Files never leave browser</p>
                </div>

                <div className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Member Since</span>
                    <span className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-[#864FFE]">
                      <Sparkles className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-2 text-base sm:text-lg font-bold truncate">{user.createdAt}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
              </div>

              {/* Plan Upgrade Banner (For Free Members) */}
              {!isPaid ? (
                <div className="rounded-3xl border border-primary/20 bg-linear-to-r from-[#864FFE]/10 via-purple-50/50 to-indigo-50/40 dark:from-[#864FFE]/15 dark:via-purple-950/20 dark:to-background p-6 sm:p-8 shadow-xs">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="max-w-xl">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-[#864FFE] px-3 py-1 text-xs font-bold text-white mb-3">
                        <Sparkles className="h-3.5 w-3.5" />
                        Upgrade to {plans.paidName || 'Pro'}
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                        Supercharge your workflow with Pro benefits
                      </h2>
                      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                        Unlock maximum batch file sizes, priority client-side processing, high-capacity exports, and instant access to upcoming AI utilities and prompts.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-foreground">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-[#864FFE]" /> Unlimited Batch Processing
                        </span>
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-[#864FFE]" /> Priority Client-Side Engine
                        </span>
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-[#864FFE]" /> Advanced File Size Limits
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                      <UpgradeAction plans={plans} />
                      <button
                        type="button"
                        onClick={() => switchTab('billing')}
                        className="inline-flex items-center justify-center rounded-full border border-border/80 bg-background/80 hover:bg-accent px-5 py-2.5 text-sm font-semibold transition-colors"
                      >
                        Compare Plans
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl border border-amber-300/40 bg-linear-to-r from-amber-500/10 via-amber-100/30 to-background dark:from-amber-950/30 dark:to-background p-6 sm:p-8 shadow-xs">
                  <div className="flex items-start gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md">
                      <Crown className="h-6 w-6" />
                    </span>
                    <div>
                      <h2 className="text-xl font-bold tracking-tight text-foreground">Pro Membership Active</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Thank you for supporting Linkstry! You have full access to all features, priority batch processing, and an ad-free environment.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Quick Launch Featured Tools */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Quick Launch Tools</h2>
                    <p className="text-xs sm:text-sm text-muted-foreground">Most popular utilities ready to use immediately</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab('tools')}
                    className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#864FFE] hover:underline cursor-pointer"
                  >
                    <span>View all 449 tools</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {featuredTools.map((tool) => (
                    <a
                      key={tool.id}
                      href={`/dashboard?tab=tools&tool=${tool.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        handleOpenTool(tool.slug);
                      }}
                      className="group relative flex flex-col justify-between rounded-2xl border border-border/70 bg-card p-5 hover:border-[#864FFE]/60 hover:shadow-md transition-all duration-200 cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                            {tool.categoryName || 'Utility'}
                          </span>
                          <span className="text-[#864FFE] opacity-0 group-hover:opacity-100 transition-opacity">
                            <ChevronRight className="h-4 w-4" />
                          </span>
                        </div>
                        <h3 className="font-bold text-foreground group-hover:text-[#864FFE] transition-colors">
                          {tool.name}
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {tool.shortDesc}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs font-medium text-[#864FFE]">
                        <span>Launch Tool</span>
                        <Zap className="h-3.5 w-3.5" />
                      </div>
                    </a>
                  ))}
                </div>
              </div>

              {/* Categories Fast Jump */}
              <div>
                <div className="mb-4">
                  <h2 className="text-xl font-bold tracking-tight">Explore Categories</h2>
                  <p className="text-xs sm:text-sm text-muted-foreground">Jump directly into any category</p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        switchTab('tools');
                        handleSelectCategory(cat.slug);
                        setToolsMenuOpen(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-card px-3.5 py-2 text-xs font-semibold hover:border-[#864FFE] hover:text-[#864FFE] hover:bg-card/80 transition-colors shadow-2xs cursor-pointer"
                    >
                      <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{cat.name}</span>
                      <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-muted-foreground">
                        {cat.toolCount}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Account Security & Details */}
              <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-xs">
                <h2 className="text-base font-bold text-foreground mb-4">Account Security & Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" /> Email Address
                    </p>
                    <p className="mt-1 font-semibold text-foreground break-all">{user.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5" /> Sign-in Method
                    </p>
                    <p className="mt-1 font-semibold text-foreground">
                      {user.methods.map((m) => PROVIDER_LABEL[m as keyof typeof PROVIDER_LABEL] ?? m).join(', ') || 'Password'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5" /> Current Session
                    </p>
                    <p className="mt-1 font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified & Encrypted
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 2: ALL TOOLS */}
          {/* ===================================================================== */}
          {activeTab === 'tools' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {activeToolSlug ? (
                /* ============================================================= */
                /* EMBEDDED TOOL WORKSPACE (OPTION A) */
                /* ============================================================= */
                <div className="space-y-6 animate-in fade-in duration-200">
                  {/* Top Bar with Breadcrumbs and Quick Controls */}
                  <div className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    {/* Breadcrumbs */}
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground flex-wrap">
                      <button
                        type="button"
                        onClick={handleCloseTool}
                        className="hover:text-foreground font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Back to All Tools catalog"
                      >
                        <Boxes className="h-4 w-4 text-[#864FFE]" />
                        <span>All Tools</span>
                      </button>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                      {currentTool?.category && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (currentTool?.categorySlug) handleSelectCategory(currentTool.categorySlug);
                              handleCloseTool();
                            }}
                            className="hover:text-foreground transition-colors cursor-pointer"
                            title={`View all in ${currentTool.category}`}
                          >
                            {currentTool.category}
                          </button>
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                        </>
                      )}
                      <span className="font-bold text-foreground truncate max-w-[200px] sm:max-w-[320px]">
                        {currentTool?.name || activeToolSlug}
                      </span>
                    </div>

                    {/* Action Controls */}
                    <div className="flex items-center gap-2">
                      {/* Sidebar Collapse Toggle in Tool Bar */}
                      <button
                        type="button"
                        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/70 bg-muted/40 hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title={sidebarCollapsed ? 'Expand sidebar [ > ]' : 'Collapse sidebar to wide workspace [ < ]'}
                      >
                        {sidebarCollapsed ? (
                          <>
                            <PanelLeftOpen className="h-3.5 w-3.5 text-[#864FFE]" />
                            <span className="hidden sm:inline">Expand Sidebar</span>
                          </>
                        ) : (
                          <>
                            <PanelLeftClose className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Wide View</span>
                          </>
                        )}
                      </button>

                      {/* Standalone Tab Link */}
                      <a
                        href={`/tools/${activeToolSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/70 bg-muted/40 hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                        title="Open standalone page in new browser tab"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span className="hidden md:inline">Open in Tab</span>
                      </a>

                      {/* Close Tool / Back to Catalog */}
                      <button
                        type="button"
                        onClick={handleCloseTool}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#864FFE]/10 hover:bg-[#864FFE]/20 text-[#864FFE] text-xs font-bold transition-colors cursor-pointer"
                        title="Close tool and return to catalog"
                      >
                        <X className="h-4 w-4" />
                        <span>Close Tool</span>
                      </button>
                    </div>
                  </div>

                  {/* Tool Engine Container */}
                  <div className="rounded-3xl border border-border/70 bg-card p-5 sm:p-8 shadow-xs">
                    {toolLoading ? (
                      <div className="py-24 flex flex-col items-center justify-center text-center">
                        <Loader2 className="h-10 w-10 text-[#864FFE] animate-spin mb-4" />
                        <p className="text-base font-bold text-foreground">Loading tool workspace...</p>
                        <p className="text-xs text-muted-foreground mt-1">Initializing client-side sandbox</p>
                      </div>
                    ) : toolError ? (
                      <div className="py-12 text-center max-w-md mx-auto">
                        <AlertCircle className="h-10 w-10 text-rose-500 mx-auto mb-3" />
                        <h3 className="text-lg font-bold text-foreground">Failed to load tool</h3>
                        <p className="text-xs text-muted-foreground mt-1 mb-4">{toolError}</p>
                        <div className="flex items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleOpenTool(activeToolSlug)}
                            className="px-4 py-2 rounded-xl bg-[#864FFE] text-white text-xs font-bold hover:bg-[#723be8] cursor-pointer"
                          >
                            Try Again
                          </button>
                          <button
                            type="button"
                            onClick={handleCloseTool}
                            className="px-4 py-2 rounded-xl bg-muted text-foreground text-xs font-semibold hover:bg-muted/80 cursor-pointer"
                          >
                            Back to Catalog
                          </button>
                        </div>
                      </div>
                    ) : currentTool ? (
                      <div className="space-y-6">
                        <ToolEngine tool={currentTool} embedded={true} />
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                /* ============================================================= */
                /* REGULAR CATALOG VIEW */
                /* ============================================================= */
                <>
                  <div className="pb-5 border-b border-border/80">
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">All Tools Catalog</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Browse and instantly launch any of the {allTools.length} free in-browser utilities.
                    </p>
                  </div>

                  {/* Search and Category Filter Bar */}
                  <div className="space-y-4">
                    <div className="relative">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <input
                        type="text"
                        value={toolSearch}
                        onChange={(e) => setToolSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && filteredTools.length > 0) {
                            e.preventDefault();
                            handleOpenTool(filteredTools[0].slug);
                          }
                        }}
                        aria-label="Search tools by name, topic, or keyword"
                        placeholder="Search tools by name, topic, or keyword (e.g., pdf, image, json, hash)..."
                        className="w-full h-12 pl-12 pr-4 rounded-2xl border border-input bg-card text-foreground placeholder:text-muted-foreground/60 text-sm focus:outline-none focus:border-[#864FFE] focus:ring-4 focus:ring-[#864FFE]/15 transition-all shadow-xs"
                      />
                      {toolSearch && (
                        <button
                          type="button"
                          onClick={() => setToolSearch('')}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    </div>

                  {/* Filtered Tools Grid and Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>Showing <strong>{filteredTools.length}</strong> of {allTools.length} tools</span>
                      {selectedCategory !== 'all' && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-foreground">
                            {categories.find((c) => c.slug === selectedCategory)?.name}
                          </span>
                        </>
                      )}
                      {toolSearch && (
                        <>
                          <span>·</span>
                          <span>matching &ldquo;{toolSearch}&rdquo;</span>
                        </>
                      )}
                    </div>

                    {(selectedCategory !== 'all' || toolSearch) && (
                      <button
                        type="button"
                        onClick={() => {
                          setToolSearch('');
                          handleSelectCategory('all');
                        }}
                        className="text-[11px] font-semibold text-[#864FFE] hover:underline cursor-pointer"
                      >
                        Reset all filters
                      </button>
                    )}
                  </div>

                  {filteredTools.length === 0 ? (
                    <div className="rounded-3xl border border-border/80 bg-card p-12 text-center">
                      <Wrench className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
                      <h3 className="font-bold text-foreground">No matching tools found</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Try searching with a different keyword or select another category.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setToolSearch('');
                          handleSelectCategory('all');
                        }}
                        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#864FFE] text-xs font-bold text-white hover:bg-[#723be8] cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredTools.map((tool) => (
                        <a
                          key={tool.id}
                          href={`/dashboard?tab=tools&tool=${tool.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            handleOpenTool(tool.slug);
                          }}
                          className="group flex flex-col justify-between rounded-2xl border border-border/70 bg-card p-5 hover:border-[#864FFE]/60 hover:shadow-md transition-all duration-200 cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                                {tool.categoryName || 'Tool'}
                              </span>
                            </div>
                            <h3 className="font-bold text-sm sm:text-base text-foreground group-hover:text-[#864FFE] transition-colors">
                              {tool.name}
                            </h3>
                            <p className="mt-1 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                              {tool.shortDesc}
                            </p>
                          </div>
                          <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs font-semibold text-[#864FFE]">
                            <span>Open Tool</span>
                            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 3: MY ACCOUNT */}
          {/* ===================================================================== */}
          {activeTab === 'account' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="pb-5 border-b border-border/80">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">My Account</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  View and manage your personal profile, credentials, and account settings.
                </p>
              </div>

              {/* Status alerts if any */}
              {nameStatus && (
                <div
                  className={cn(
                    'p-4 rounded-xl text-sm flex items-center justify-between border animate-in fade-in slide-in-from-top-1',
                    nameStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    {nameStatus.type === 'success' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <span className="font-medium">{nameStatus.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNameStatus(null)}
                    className="text-xs opacity-70 hover:opacity-100 font-semibold px-2 py-1"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {passwordStatus && (
                <div
                  className={cn(
                    'p-4 rounded-xl text-sm flex items-center justify-between border animate-in fade-in slide-in-from-top-1',
                    passwordStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    {passwordStatus.type === 'success' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <span className="font-medium">{passwordStatus.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPasswordStatus(null)}
                    className="text-xs opacity-70 hover:opacity-100 font-semibold px-2 py-1"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Profile Card */}
              <div className="rounded-2xl border border-border/70 bg-card p-6 sm:p-7 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#864FFE] to-[#A87FFB] text-2xl font-extrabold text-white shadow-sm shrink-0">
                      {getInitials(display).slice(0, 2)}
                    </span>
                    <div>
                      {!isEditingName ? (
                        <div className="flex items-center gap-3">
                          <h2 className="text-xl sm:text-2xl font-bold text-foreground">{display}</h2>
                          <button
                            type="button"
                            onClick={() => {
                              setNameInput(display);
                              setIsEditingName(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-muted hover:bg-[#864FFE]/10 text-muted-foreground hover:text-[#864FFE] transition-colors border border-border/60 cursor-pointer"
                            title="Edit profile name"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit Name</span>
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleSaveName} className="flex flex-wrap items-center gap-2 mt-1">
                          <input
                            type="text"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            placeholder="Enter your full name"
                            maxLength={70}
                            autoFocus
                            disabled={nameSaving}
                            className="px-3 py-1.5 rounded-lg border border-[#864FFE] bg-background text-foreground text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#864FFE]/20 min-w-[200px]"
                          />
                          <button
                            type="submit"
                            disabled={nameSaving || !nameInput.trim()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#864FFE] text-white hover:bg-[#743ee8] transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {nameSaving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            <span>Save</span>
                          </button>
                          <button
                            type="button"
                            disabled={nameSaving}
                            onClick={() => {
                              setIsEditingName(false);
                              setNameInput(displayName);
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-muted hover:bg-muted/80 text-muted-foreground transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      )}
                      <p className="text-sm text-muted-foreground mt-1">{user.email}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 px-2.5 py-0.5 text-xs font-semibold">
                          <BadgeCheck className="h-3.5 w-3.5" /> Active Account
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-xs font-semibold">
                          {isPaid ? 'Pro Subscriber' : 'Free Tier Member'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-border/70 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Account ID</p>
                    <p className="mt-1 font-mono text-xs text-foreground bg-muted p-2 rounded-lg truncate">{user.id}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Registration Date</p>
                    <p className="mt-1 font-medium text-foreground p-2">{user.createdAt}</p>
                  </div>
                </div>
              </div>

              {/* Password & Security Card */}
              <div className="rounded-2xl border border-border/70 bg-card p-6 sm:p-7 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Password & Credentials</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Ensure your account stays secure by using a strong password.
                    </p>
                  </div>
                  {!isChangingPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsChangingPassword(true);
                        setPasswordStatus(null);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#864FFE] hover:bg-[#743ee8] text-white transition-all shadow-xs shrink-0 cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Change Password</span>
                    </button>
                  )}
                </div>

                {!isChangingPassword ? (
                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/60 bg-muted/20">
                      <div className="flex items-center gap-3">
                        <KeyRound className="h-5 w-5 text-[#864FFE]" />
                        <div>
                          <p className="text-sm font-bold text-foreground">Account Password</p>
                          <p className="text-xs text-muted-foreground">•••••••••••• (Encrypted & secure)</p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full">
                        Configured
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/60 bg-muted/20">
                      <div className="flex items-center gap-3">
                        <Shield className="h-5 w-5 text-[#864FFE]" />
                        <div>
                          <p className="text-sm font-bold text-foreground">Session Protection</p>
                          <p className="text-xs text-muted-foreground">Encrypted HttpOnly cookie session</p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full">
                        Active
                      </span>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleChangePassword} className="mt-5 space-y-4 max-w-xl animate-in fade-in duration-200">
                    <div className="p-4 rounded-xl bg-muted/30 border border-border/60 space-y-4">
                      {/* Current Password */}
                      <div>
                        <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                          Current Password
                        </label>
                        <div className="relative">
                          <input
                            type={showCurrentPassword ? 'text' : 'password'}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Enter current password"
                            required
                            disabled={passwordSaving}
                            className="w-full pr-10 pl-3.5 py-2 rounded-xl border border-border/80 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#864FFE]/30 focus:border-[#864FFE]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      {/* New Password */}
                      <div>
                        <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                          New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Enter new password (min. 8 characters)"
                            required
                            disabled={passwordSaving}
                            className="w-full pr-10 pl-3.5 py-2 rounded-xl border border-border/80 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#864FFE]/30 focus:border-[#864FFE]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Must be at least 8 characters and include at least one letter and one number.
                        </p>
                      </div>

                      {/* Confirm New Password */}
                      <div>
                        <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                            required
                            disabled={passwordSaving}
                            className="w-full pr-10 pl-3.5 py-2 rounded-xl border border-border/80 bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-[#864FFE]/30 focus:border-[#864FFE]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={passwordSaving || !currentPassword || !newPassword || !confirmPassword}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#864FFE] hover:bg-[#743ee8] text-white transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                      >
                        {passwordSaving ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Updating...</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-4 w-4" />
                            <span>Update Password</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={passwordSaving}
                        onClick={() => {
                          setIsChangingPassword(false);
                          setCurrentPassword('');
                          setNewPassword('');
                          setConfirmPassword('');
                        }}
                        className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-muted hover:bg-muted/80 text-muted-foreground transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Privacy Notice */}
              <div className="rounded-2xl border border-blue-200/50 bg-blue-50/40 dark:bg-blue-950/20 p-5 text-sm">
                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-foreground">Privacy Protection Guarantee</h3>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                      Linkstry runs tool computations inside your local browser sandbox using WebAssembly and client-side JavaScript.
                      Your uploaded images, PDFs, text, and financial numbers are never transmitted to or saved on remote servers.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 4: BILLING */}
          {/* ===================================================================== */}
          {activeTab === 'billing' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="pb-5 border-b border-border/80">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Billing & Plans</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Review your current plan benefits, billing details, and subscription upgrade options.
                </p>
              </div>

              {/* Current Active Plan Card */}
              <div className="rounded-3xl border border-border/70 bg-card p-6 sm:p-8 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/70">
                  <div>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Current Tier</span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground mt-1 flex items-center gap-2">
                      {isPaid ? plans.paidName || 'Pro Plan' : plans.freeName || 'Free Plan'}
                      <span
                        className={cn(
                          'text-xs font-bold px-2.5 py-0.5 rounded-full',
                          isPaid ? 'bg-amber-100 text-amber-800' : 'bg-primary/10 text-primary'
                        )}
                      >
                        {isPaid ? 'Active Pro' : 'Free Forever'}
                      </span>
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {isPaid
                        ? 'Your subscription is active with full priority access.'
                        : 'You are on the complimentary free tier with unlimited access to 449 tools.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {!isPaid ? (
                      <UpgradeAction plans={plans} />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 text-xs font-bold">
                        <Check className="h-4 w-4" /> Subscription Active
                      </span>
                    )}
                  </div>
                </div>

                {/* Plan Features Checklist */}
                <div className="mt-6">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Included in your plan</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#864FFE]" />
                      <span>449+ Full Utility Catalog</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#864FFE]" />
                      <span>100% In-Browser Client Privacy</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#864FFE]" />
                      <span>Unlimited Tool Executions</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={cn('h-4 w-4', isPaid ? 'text-amber-500' : 'text-muted-foreground/60')} />
                      <span className={cn(!isPaid && 'text-muted-foreground')}>Dedicated Cloud Storage for Saved Work</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={cn('h-4 w-4', isPaid ? 'text-amber-500' : 'text-muted-foreground/60')} />
                      <span className={cn(!isPaid && 'text-muted-foreground')}>Priority File Compression & Conversion</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className={cn('h-4 w-4', isPaid ? 'text-amber-500' : 'text-muted-foreground/60')} />
                      <span className={cn(!isPaid && 'text-muted-foreground')}>Early Access to AI Prompts & Templates</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Comparison Box */}
              {!isPaid && (
                <div className="rounded-3xl border border-primary/20 bg-linear-to-r from-purple-500/10 via-purple-50/50 to-background dark:from-purple-950/20 dark:to-background p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold text-[#864FFE] uppercase tracking-wider">Special Pro Perks</span>
                      <h3 className="text-xl font-bold mt-1">Want maximum processing power?</h3>
                      <p className="mt-1 text-xs sm:text-sm text-muted-foreground max-w-xl">
                        Upgrade to Pro to unlock maximum batch file processing, higher file limits, and priority access to upcoming AI utilities.
                      </p>
                    </div>
                    <Link
                      href="/pricing"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#864FFE] text-white text-xs sm:text-sm font-bold shadow-sm hover:bg-[#723be8] transition-colors shrink-0"
                    >
                      <span>Explore Pricing Plans</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===================================================================== */}
          {/* TAB 5: SETTINGS */}
          {/* ===================================================================== */}
          {activeTab === 'settings' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="pb-5 border-b border-border/80">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Settings & Preferences</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Customize your theme, manage browser cache data, and account preferences.
                </p>
              </div>

              {/* Theme Settings */}
              <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-xs">
                <h2 className="text-base font-bold text-foreground mb-1">Color Theme</h2>
                <p className="text-xs text-muted-foreground mb-4">Choose how Linkstry looks to you on this device.</p>

                <div className="grid grid-cols-3 gap-3 max-w-md">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={cn(
                      'flex flex-col items-center gap-2 p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                      theme === 'light'
                        ? 'border-[#864FFE] bg-[#864FFE]/10 ring-2 ring-[#864FFE]/20 text-foreground'
                        : 'border-border/70 hover:border-border text-muted-foreground'
                    )}
                  >
                    <Sun className="h-5 w-5" />
                    <span>Light Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={cn(
                      'flex flex-col items-center gap-2 p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                      theme === 'dark'
                        ? 'border-[#864FFE] bg-[#864FFE]/10 ring-2 ring-[#864FFE]/20 text-foreground'
                        : 'border-border/70 hover:border-border text-muted-foreground'
                    )}
                  >
                    <Moon className="h-5 w-5" />
                    <span>Dark Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme('system')}
                    className={cn(
                      'flex flex-col items-center gap-2 p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer',
                      theme === 'system'
                        ? 'border-[#864FFE] bg-[#864FFE]/10 ring-2 ring-[#864FFE]/20 text-foreground'
                        : 'border-border/70 hover:border-border text-muted-foreground'
                    )}
                  >
                    <Monitor className="h-5 w-5" />
                    <span>System Sync</span>
                  </button>
                </div>
              </div>

              {/* Browser Local Storage & Cache */}
              <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-xs">
                <h2 className="text-base font-bold text-foreground mb-1">Local Storage & History</h2>
                <p className="text-xs text-muted-foreground mb-4">
                  Linkstry saves your favorite tools and recently opened tools in your local browser storage.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/60 bg-muted/20">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Clear Recent & Favorite Tools</p>
                    <p className="text-xs text-muted-foreground">Wipes local history of recently used utilities from this browser.</p>
                  </div>
                  <button
                    type="button"
                    onClick={clearBrowserCache}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{cacheCleared ? 'Cleared!' : 'Clear Cache'}</span>
                  </button>
                </div>
              </div>

              {/* Session Control */}
              <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-xs">
                <h2 className="text-base font-bold text-foreground mb-1">Session Management</h2>
                <p className="text-xs text-muted-foreground mb-4">Sign out of your current session on this device.</p>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-muted-foreground">Signed in as <strong>{user.email}</strong></span>
                  <LogoutButton />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
