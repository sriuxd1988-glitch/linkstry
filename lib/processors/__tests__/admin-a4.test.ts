import { describe, expect, it } from 'vitest';
import { UserUpdateSchema, deleteBlockedReason, describeDevice, parseUserFilters, updateBlockedReason } from '@/lib/user-admin';
import { DEFAULT_PLANS, PlansSchema } from '@/lib/site-config';
import { fillDays, lastDays, percentChange } from '@/lib/dashboard-stats';

const admin = { targetPlan: 'admin' as const, targetStatus: 'ACTIVE' as const };

describe('account changes', () => {
  it('stops admins locking themselves out', () => {
    expect(updateBlockedReason({ self: true, ...admin, change: { plan: 'free' }, activeAdmins: 3 })).toMatch(/own admin access/);
    expect(updateBlockedReason({ self: true, ...admin, change: { status: 'BANNED' }, activeAdmins: 3 })).toMatch(/your own account/);
    expect(updateBlockedReason({ self: true, ...admin, change: { name: 'Me' }, activeAdmins: 1 })).toBeNull();
  });

  it('always keeps one active admin', () => {
    expect(updateBlockedReason({ self: false, ...admin, change: { plan: 'paid' }, activeAdmins: 1 })).toMatch(/only active admin/);
    expect(updateBlockedReason({ self: false, ...admin, change: { status: 'INACTIVE' }, activeAdmins: 1 })).toMatch(/only active admin/);
    expect(updateBlockedReason({ self: false, ...admin, change: { plan: 'paid' }, activeAdmins: 2 })).toBeNull();
    // A suspended admin isn't counted, so changing them is fine
    expect(updateBlockedReason({ self: false, targetPlan: 'admin', targetStatus: 'INACTIVE', change: { plan: 'free' }, activeAdmins: 1 })).toBeNull();
    expect(updateBlockedReason({ self: false, targetPlan: 'free', targetStatus: 'ACTIVE', change: { plan: 'admin' }, activeAdmins: 1 })).toBeNull();
  });

  it('guards deleting accounts the same way', () => {
    expect(deleteBlockedReason({ self: true, targetPlan: 'free', targetStatus: 'ACTIVE', activeAdmins: 2 })).toMatch(/your own account/);
    expect(deleteBlockedReason({ self: false, ...admin, activeAdmins: 1 })).toMatch(/only active admin/);
    expect(deleteBlockedReason({ self: false, targetPlan: 'paid', targetStatus: 'ACTIVE', activeAdmins: 1 })).toBeNull();
  });

  it('validates changes', () => {
    expect(UserUpdateSchema.safeParse({}).success).toBe(false);
    expect(UserUpdateSchema.safeParse({ plan: 'vip' }).success).toBe(false);
    expect(UserUpdateSchema.safeParse({ status: 'BANNED' }).success).toBe(true);
  });
});

describe('users list', () => {
  it('reads filters from the address and ignores junk', () => {
    expect(parseUserFilters({ q: '  asha ', plan: 'paid', status: 'BANNED', page: '3' })).toEqual({ q: 'asha', plan: 'paid', status: 'BANNED', page: 3 });
    expect(parseUserFilters({ plan: 'vip', status: 'gone', page: '-4' })).toEqual({ q: '', plan: undefined, status: undefined, page: 1 });
    expect(parseUserFilters({ page: 'abc' }).page).toBe(1);
  });

  it('names devices from their browser details', () => {
    expect(describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36')).toBe('Chrome on macOS');
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iOS');
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36 Edg/130.0')).toBe('Edge on Windows');
    expect(describeDevice(null)).toBe('Unknown device');
  });
});

describe('plans', () => {
  it('needs a button before the paid plan goes on sale', () => {
    expect(PlansSchema.safeParse(DEFAULT_PLANS).success).toBe(true);
    expect(PlansSchema.safeParse({ ...DEFAULT_PLANS, paidAvailable: true, buttonHref: '' }).success).toBe(false);
    expect(PlansSchema.safeParse({ ...DEFAULT_PLANS, paidAvailable: true, buttonHref: 'https://rzp.io/l/pro' }).success).toBe(true);
    expect(PlansSchema.safeParse({ ...DEFAULT_PLANS, buttonHref: 'javascript:alert(1)' }).success).toBe(false);
    expect(PlansSchema.safeParse({ ...DEFAULT_PLANS, paidFeatures: [''] }).success).toBe(false);
  });
});

describe('dashboard numbers', () => {
  it('lists the last days and fills gaps with zero', () => {
    const days = lastDays(3, new Date('2026-10-24T22:00:00Z'));
    expect(days).toEqual(['2026-10-22', '2026-10-23', '2026-10-24']);
    expect(fillDays(days, [{ day: '2026-10-24', count: 5 }, { day: '2026-10-22', count: 1 }])).toEqual([1, 0, 5]);
  });

  it('compares with the previous week', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(5, 0)).toBeNull();
  });
});
