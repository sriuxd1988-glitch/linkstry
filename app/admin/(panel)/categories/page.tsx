"use client"
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Edit, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const fieldClass = 'w-full px-3 py-2 border border-input rounded bg-background focus:ring-2 focus:ring-ring focus:border-transparent';

interface CategoryForm {
  name: string;
  description: string;
  status: 'ACTIVE' | 'HIDDEN';
  sortOrder: number;
}

export default function AdminCategories() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchCategories = useCallback(async () => {
    const res = await fetch('/api/admin/categories');
    setCategories((await res.json()).categories ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const openEdit = (category: any) => {
    setEditingId(category.id);
    setForm({
      name: category.name,
      description: category.description || '',
      status: category.status,
      sortOrder: category.sortOrder,
    });
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !editingId) return;
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/admin/categories/${editingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    setSaving(false);
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error || 'Save failed');
      return;
    }
    setForm(null);
    fetchCategories();
  };

  return (
    <div>
      <p className="text-muted-foreground mb-6">
        Hidden categories and their tools are left off the public category pages.
      </p>

      <div className="overflow-x-auto border border-input rounded-lg">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-input text-xs text-muted-foreground uppercase bg-muted/50">
              <th className="p-4">Order</th>
              <th className="p-4">Name</th>
              <th className="p-4">Tools</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></td></tr>
            ) : categories.map((category) => (
              <tr key={category.id} className="border-b border-input last:border-0">
                <td className="p-4 text-sm text-muted-foreground">{category.sortOrder}</td>
                <td className="p-4">
                  <p className="font-medium">{category.name}</p>
                  <p className="text-sm text-muted-foreground">{category.description}</p>
                </td>
                <td className="p-4 text-sm">
                  <Link href={`/admin/tools?category=${category.id}`} className="text-primary hover:underline">
                    {category._count.tools}
                  </Link>
                </td>
                <td className="p-4 text-sm">
                  <span className={cn(
                    'px-2 py-0.5 rounded text-xs font-medium',
                    category.status === 'ACTIVE' ? 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                  )}>
                    {category.status === 'ACTIVE' ? 'Active' : 'Hidden'}
                  </span>
                </td>
                <td className="p-4 text-right">
                  <button onClick={() => openEdit(category)} className="p-2 rounded hover:bg-accent text-primary" title="Edit">
                    <Edit className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setForm(null)}>
          <div
            className="bg-card rounded-lg p-6 max-w-md w-full shadow-lg border"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <h3 className="text-xl font-bold mb-4">Edit Category</h3>
            {error && <div className="mb-4 p-3 rounded bg-red-50 dark:bg-red-950/40 text-red-600 text-sm">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label htmlFor="c-name" className="block text-sm font-medium mb-1">Name</label>
                <input id="c-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className={fieldClass} />
              </div>
              <div>
                <label htmlFor="c-desc" className="block text-sm font-medium mb-1">Description</label>
                <textarea id="c-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={fieldClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="c-status" className="block text-sm font-medium mb-1">Status</label>
                  <select id="c-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as CategoryForm['status'] })} className={fieldClass}>
                    <option value="ACTIVE">Active</option>
                    <option value="HIDDEN">Hidden</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="c-sort" className="block text-sm font-medium mb-1">Sort order</label>
                  <input id="c-sort" type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.valueAsNumber || 0 })} className={fieldClass} />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setForm(null)} className="flex-1 py-2 rounded bg-muted hover:bg-muted/70">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 py-2 rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
