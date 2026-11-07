'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { BarChart, Boxes, ChevronDown, Download, ExternalLink, FileText, HeartPulse, Megaphone, Newspaper, SearchCheck, Settings, History, Home, Inbox, LayoutDashboard, Link2, LogOut, Menu, Palette, PanelBottom, PanelTop, Stamp, Tag, UserRound, Users, WalletCards, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

/** The admin sections, grouped by what the owner is doing */
export const ADMIN_NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Overview', items: [{ name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard }] },
  {
    group: 'Content',
    items: [
      { name: 'Tools', href: '/admin/tools', icon: Boxes },
      { name: 'Categories', href: '/admin/categories', icon: Tag },
      { name: 'Blog', href: '/admin/blog', icon: Newspaper },
      { name: 'Pages', href: '/admin/pages', icon: FileText },
    ],
  },
  {
    group: 'Appearance',
    items: [
      { name: 'Branding', href: '/admin/branding', icon: Stamp },
      { name: 'Design system', href: '/admin/design', icon: Palette },
      { name: 'Header', href: '/admin/header', icon: PanelTop },
      { name: 'Footer', href: '/admin/footer', icon: PanelBottom },
      { name: 'Homepage', href: '/admin/homepage', icon: Home },
    ],
  },
  {
    group: 'People',
    items: [
      { name: 'Users', href: '/admin/users', icon: Users },
      { name: 'Plans', href: '/admin/plans', icon: WalletCards },
    ],
  },
  {
    group: 'Inbox',
    items: [
      { name: 'Messages', href: '/admin/messages', icon: Inbox },
      { name: 'Short links', href: '/admin/links', icon: Link2 },
    ],
  },
  {
    group: 'Insights',
    items: [
      { name: 'Analytics', href: '/admin/analytics', icon: BarChart },
      { name: 'SEO', href: '/admin/seo', icon: SearchCheck },
      { name: 'Audit log', href: '/admin/audit', icon: History },
    ],
  },
  {
    group: 'System',
    items: [
      { name: 'Settings', href: '/admin/settings', icon: Settings },
      { name: 'Ads', href: '/admin/ads', icon: Megaphone },
      { name: 'Export', href: '/admin/export', icon: Download },
      { name: 'Health', href: '/admin/health', icon: HeartPulse },
    ],
  },
];

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + '/');

interface AdminShellProps {
  user: { email: string; name: string | null };
  siteName: string;
  children: React.ReactNode;
}

export function AdminShell({ user, siteName, children }: AdminShellProps) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the drawer when the page changes; Escape closes the drawer and the account menu
  useEffect(() => setNavOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setNavOpen(false);
      setMenuOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, []);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    window.location.href = '/';
  };

  const displayName = user.name || user.email.split('@')[0];
  const initials = displayName
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  const current = ADMIN_NAV.flatMap((g) => g.items).find((n) => isActive(pathname, n.href));

  return (
    <div className="min-h-screen bg-muted/30">
      {navOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setNavOpen(false)} aria-hidden />}

      <aside
        className={cn(
          'fixed left-0 top-0 z-50 flex h-screen w-64 flex-col border-r border-border bg-card transition-transform duration-200 lg:translate-x-0',
          navOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Admin sections"
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Link href="/admin/dashboard" className="min-w-0">
            <span className="block truncate text-lg font-bold text-primary">{siteName}</span>
            <span className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Admin</span>
          </Link>
          <button className="rounded p-2 hover:bg-accent lg:hidden" onClick={() => setNavOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {ADMIN_NAV.map((group) => (
            <div key={group.group}>
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group.group}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                      )}
                    >
                      <item.icon className="h-[18px] w-[18px]" aria-hidden />
                      {item.name}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
            <ExternalLink className="h-[18px] w-[18px]" aria-hidden /> View site
          </a>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur lg:px-8">
          <button className="rounded p-2 hover:bg-accent lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open menu" aria-expanded={navOpen}>
            <Menu className="h-5 w-5" />
          </button>
          <p className="min-w-0 flex-1 truncate text-lg font-semibold">{current?.name ?? 'Admin'}</p>

          <a href="/" target="_blank" rel="noopener" className="hidden items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm font-medium hover:bg-accent sm:flex">
            <ExternalLink className="h-4 w-4" aria-hidden /> View site
          </a>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-accent"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account menu"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials}</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
            </button>
            {menuOpen && (
              <div role="menu" className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
                <div className="border-b border-border px-4 py-3">
                  <p className="truncate text-sm font-medium">{displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <Link role="menuitem" href="/dashboard" className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-accent">
                  <UserRound className="h-4 w-4" aria-hidden /> My dashboard
                </Link>
                <button role="menuitem" type="button" onClick={logout} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm hover:bg-accent">
                  <LogOut className="h-4 w-4" aria-hidden /> Log out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
