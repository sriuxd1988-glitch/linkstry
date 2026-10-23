"use client"
import Link from 'next/link';
import { Edit, Search, Plus, ExternalLink, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation';

const TOOL_TYPES = ['TEXT', 'IMAGE', 'NETWORK', 'DATA', 'CODE', 'SECURITY', 'UNIT_CONVERTER', 'FUN'];
const TOOL_MODES = ['CLIENT', 'SERVER', 'HYBRID'];
const TOOL_STATUSES = ['DRAFT', 'PUBLISHED', 'DISABLED', 'ARCHIVED'];

const STATUS_STYLES: Record<string, string> = {
  PUBLISHED: 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300',
  DRAFT: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200',
  DISABLED: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300',
  ARCHIVED: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
};

const fieldClass = 'w-full px-3 py-2 border border-input rounded bg-background focus:ring-2 focus:ring-ring focus:border-transparent';

interface ToolForm {
  name: string;
  slug: string;
  shortDesc: string;
  longDesc: string;
  categoryId: string;
  type: string;
  mode: string;
  status: string;
  featured: boolean;
  sortOrder: number;
}

const EMPTY_FORM: ToolForm = {
  name: '',
  slug: '',
  shortDesc: '',
  longDesc: '',
  categoryId: '',
  type: 'TEXT',
  mode: 'CLIENT',
  status: 'DRAFT',
  featured: false,
  sortOrder: 0,
};

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function formatLabel(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');
}

export default function AdminTools() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tools, setTools] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const filterCategory = searchParams.get('category');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ToolForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<any | null>(null);

  const fetchAll = useCallback(async () => {
    const [toolsRes, categoriesRes] = await Promise.all([
      fetch('/api/admin/tools'),
      fetch('/api/admin/categories'),
    ]);
    if (toolsRes.status === 401) {
      router.replace('/admin/login');
      return;
    }
    setTools((await toolsRes.json()).tools ?? []);
    setCategories((await categoriesRes.json()).categories ?? []);
    setLoading(false);
  }, [router]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Dashboard "Add Tool" links here with ?new=1
  useEffect(() => {
    if (searchParams.get('new') === '1' && categories.length && !form) {
      openCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, categories.length]);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tools.filter((tool) => {
      if (filterStatus !== 'all' && tool.status !== filterStatus) return false;
      if (filterCategory && tool.categoryId !== filterCategory) return false;
      if (q && !tool.name.toLowerCase().includes(q) && !tool.slug.includes(q)) return false;
      return true;
    });
  }, [tools, search, filterStatus, filterCategory]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, categoryId: filterCategory || categories[0]?.id || '' });
    setFormError(null);
  };

  const openEdit = (tool: any) => {
    setEditingId(tool.id);
    setForm({
      name: tool.name,
      slug: tool.slug,
      shortDesc: tool.shortDesc,
      longDesc: tool.longDesc || '',
      categoryId: tool.categoryId,
      type: tool.type,
      mode: tool.mode,
      status: tool.status,
      featured: tool.featured,
      sortOrder: tool.sortOrder,
    });
    setFormError(null);
  };

  const closeForm = () => {
    setForm(null);
    if (searchParams.get('new')) router.replace('/admin/tools');
  };

  const saveTool = async (data: Partial<ToolForm>, id: string | null) => {
    const res = await fetch(id ? `/api/admin/tools/${id}` : '/api/admin/tools', {
      method: id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'Save failed');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setFormError(null);
    try {
      await saveTool(form, editingId);
      closeForm();
      await fetchAll();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const confirmArchive = async () => {
    if (!archiving) return;
    await saveTool({ status: 'ARCHIVED' }, archiving.id);
    setArchiving(null);
    await fetchAll();
  };

  const update = <K extends keyof ToolForm>(key: K, value: ToolForm[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search tools..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-3 py-2 border border-input rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-input rounded-lg bg-background"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {TOOL_STATUSES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
          </select>
        </div>
        <button
          onClick={openCreate}
          disabled={!categories.length}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Add Tool
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/tools"
          className={cn('border rounded-full px-3 py-1 text-sm transition-all', !filterCategory ? 'bg-primary text-primary-foreground border-primary' : 'hover:border-primary/50')}
        >
          All categories
        </Link>
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/admin/tools?category=${category.id}`}
            className={cn(
              'border rounded-full px-3 py-1 text-sm transition-all',
              filterCategory === category.id ? 'bg-primary text-primary-foreground border-primary' : 'hover:border-primary/50'
            )}
          >
            {category.name} <span className="opacity-70">{category._count.tools}</span>
          </Link>
        ))}
      </div>

      <div className="mt-5 overflow-x-auto border border-input rounded-lg">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-input text-xs text-muted-foreground uppercase bg-muted/50">
              <th className="p-4">Name</th>
              <th className="p-4">Category</th>
              <th className="p-4">Type</th>
              <th className="p-4">Mode</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></td></tr>
            ) : filteredTools.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No tools found</td></tr>
            ) : filteredTools.map((tool) => (
              <tr key={tool.id} className="border-b border-input last:border-0">
                <td className="p-4">
                  <button onClick={() => openEdit(tool)} className="font-medium hover:text-primary transition-colors text-left">
                    {tool.name}
                  </button>
                  <p className="text-xs text-muted-foreground font-mono">{tool.slug}</p>
                </td>
                <td className="p-4 text-sm text-muted-foreground">{tool.category?.name || '—'}</td>
                <td className="p-4 text-sm">{formatLabel(tool.type)}</td>
                <td className="p-4 text-sm">{formatLabel(tool.mode)}</td>
                <td className="p-4 text-sm">
                  <span className={cn('px-2 py-0.5 rounded text-xs font-medium', STATUS_STYLES[tool.status])}>
                    {formatLabel(tool.status)}
                  </span>
                  {tool.featured && <span className="ml-1 px-2 py-0.5 rounded text-xs bg-primary/10 text-primary">Featured</span>}
                </td>
                <td className="p-4">
                  <div className="flex justify-end gap-1">
                    {tool.status === 'PUBLISHED' && (
                      <Link href={`/tools/${tool.slug}`} target="_blank" className="p-2 rounded hover:bg-accent" title="View on site">
                        <ExternalLink className="h-4 w-4" />
                      </Link>
                    )}
                    <button onClick={() => openEdit(tool)} className="p-2 rounded hover:bg-accent text-primary" title="Edit">
                      <Edit className="h-4 w-4" />
                    </button>
                    {tool.status !== 'ARCHIVED' && (
                      <button onClick={() => setArchiving(tool)} className="px-2 rounded hover:bg-red-50 text-red-600 text-sm" title="Archive">
                        Archive
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create / edit modal */}
      {form && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={closeForm}>
          <div
            className="bg-card rounded-lg p-6 max-w-lg w-full shadow-lg border max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tool-form-title"
          >
            <h3 id="tool-form-title" className="text-xl font-bold mb-4">{editingId ? 'Edit Tool' : 'Add New Tool'}</h3>
            {formError && <div className="mb-4 p-3 rounded bg-red-50 dark:bg-red-950/40 text-red-600 text-sm">{formError}</div>}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label htmlFor="f-name" className="block text-sm font-medium mb-1">Name</label>
                <input
                  id="f-name"
                  value={form.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setForm((prev) => prev && ({
                      ...prev,
                      name,
                      // Keep the slug in sync while creating, until it's edited by hand
                      slug: !editingId && prev.slug === slugify(prev.name) ? slugify(name) : prev.slug,
                    }));
                  }}
                  required
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="f-slug" className="block text-sm font-medium mb-1">Slug</label>
                <input id="f-slug" value={form.slug} onChange={(e) => update('slug', e.target.value)} required className={cn(fieldClass, 'font-mono')} />
              </div>
              <div>
                <label htmlFor="f-short" className="block text-sm font-medium mb-1">Short Description</label>
                <input id="f-short" value={form.shortDesc} onChange={(e) => update('shortDesc', e.target.value)} required className={fieldClass} />
              </div>
              <div>
                <label htmlFor="f-long" className="block text-sm font-medium mb-1">Long Description</label>
                <textarea id="f-long" rows={3} value={form.longDesc} onChange={(e) => update('longDesc', e.target.value)} className={fieldClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="f-cat" className="block text-sm font-medium mb-1">Category</label>
                  <select id="f-cat" value={form.categoryId} onChange={(e) => update('categoryId', e.target.value)} required className={fieldClass}>
                    <option value="" disabled>Select category</option>
                    {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-status" className="block text-sm font-medium mb-1">Status</label>
                  <select id="f-status" value={form.status} onChange={(e) => update('status', e.target.value)} className={fieldClass}>
                    {TOOL_STATUSES.map((s) => <option key={s} value={s}>{formatLabel(s)}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-type" className="block text-sm font-medium mb-1">Type</label>
                  <select id="f-type" value={form.type} onChange={(e) => update('type', e.target.value)} className={fieldClass}>
                    {TOOL_TYPES.map((t) => <option key={t} value={t}>{formatLabel(t)}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-mode" className="block text-sm font-medium mb-1">Mode</label>
                  <select id="f-mode" value={form.mode} onChange={(e) => update('mode', e.target.value)} className={fieldClass}>
                    {TOOL_MODES.map((m) => <option key={m} value={m}>{formatLabel(m)}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="f-sort" className="block text-sm font-medium mb-1">Sort order</label>
                  <input id="f-sort" type="number" min={0} value={form.sortOrder} onChange={(e) => update('sortOrder', e.target.valueAsNumber || 0)} className={fieldClass} />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium mt-6">
                  <input type="checkbox" checked={form.featured} onChange={(e) => update('featured', e.target.checked)} className="h-4 w-4" />
                  Featured on homepage
                </label>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={closeForm} className="flex-1 py-2 rounded bg-muted hover:bg-muted/70 transition-colors">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
                  {saving ? 'Saving...' : editingId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Archive confirmation */}
      {archiving && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-lg p-6 max-w-md w-full shadow-lg border" role="alertdialog" aria-modal="true">
            <h3 className="text-xl font-bold mb-4">Archive Tool</h3>
            <p className="text-muted-foreground mb-6">
              Archive <strong>{archiving.name}</strong>? It will be removed from the public site. You can restore it later by changing its status.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setArchiving(null)} className="flex-1 py-2 rounded bg-muted hover:bg-muted/70 transition-colors">Cancel</button>
              <button onClick={confirmArchive} className="flex-1 py-2 rounded bg-red-600 text-white hover:bg-red-500 transition-colors">Archive</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
