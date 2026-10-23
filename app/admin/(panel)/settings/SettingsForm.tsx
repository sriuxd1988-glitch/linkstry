"use client"
import { useState } from 'react';
import type { SiteSettings } from '@/lib/site-settings';

const fieldClass = 'w-full px-3 py-2 border border-input rounded bg-background focus:ring-2 focus:ring-ring focus:border-transparent';

export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState<{ type: 'ok' | 'error'; message: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setStatus(
      res.ok
        ? { type: 'ok', message: 'Settings saved' }
        : { type: 'error', message: (await res.json().catch(() => ({}))).error || 'Save failed' }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
      {status && (
        <div className={status.type === 'ok' ? 'p-3 rounded bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400 text-sm' : 'p-3 rounded bg-red-50 dark:bg-red-950/40 text-red-600 text-sm'}>
          {status.message}
        </div>
      )}
      <div>
        <label htmlFor="s-name" className="block text-sm font-medium mb-1">Site name</label>
        <input id="s-name" value={settings.siteName} onChange={(e) => setSettings({ ...settings, siteName: e.target.value })} className={fieldClass} />
      </div>
      <div>
        <label htmlFor="s-tagline" className="block text-sm font-medium mb-1">Tagline</label>
        <input id="s-tagline" value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} className={fieldClass} />
      </div>
      <div>
        <label htmlFor="s-email" className="block text-sm font-medium mb-1">Contact email</label>
        <input id="s-email" type="email" value={settings.contactEmail} onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })} className={fieldClass} />
        <p className="mt-1 text-xs text-muted-foreground">Shown on the public Contact page.</p>
      </div>
      <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
        {saving ? 'Saving...' : 'Save settings'}
      </button>
    </form>
  );
}
