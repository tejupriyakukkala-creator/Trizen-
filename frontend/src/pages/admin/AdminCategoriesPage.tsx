import React, { useCallback, useEffect, useState } from 'react';
import { FolderKanban, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { ErrorState, Skeleton } from '@/components/common/States';
import { providerService } from '@/services/providerService';
import { adminService } from '@/services/adminService';
import { extractApiError } from '@/services/api';
import { Category } from '@/types';

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [subcategoriesInput, setSubcategoriesInput] = useState('');
  const [creating, setCreating] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await providerService.getCategories();
      setCategories(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load service categories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Category name is required.');
      return;
    }

    setCreating(true);
    try {
      const subs = subcategoriesInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await adminService.createCategory({
        name: name.trim(),
        description: description.trim(),
        subcategories: subs,
      });
      setCategories((prev) => [...prev, created]);
      setName('');
      setDescription('');
      setSubcategoriesInput('');
      toast.success(`Category "${created.name}" added.`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to create category.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <PortalLayout
      title="Service Categories"
      subtitle="View and extend the service categories and subcategories available during provider onboarding"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <form onSubmit={handleCreate} className="card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">Add Service Category</h2>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Category Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Solar & Energy"
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of services covered..."
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Subcategories (comma-separated)
              </label>
              <input
                type="text"
                value={subcategoriesInput}
                onChange={(e) => setSubcategoriesInput(e.target.value)}
                placeholder="Panel Installation, Battery Storage, Inspection"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={creating} className="btn-primary w-full">
              <Plus className="h-4 w-4" />
              {creating ? 'Adding...' : 'Create Category'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8">
          {loading && <Skeleton className="h-80 w-full" />}
          {!loading && error && <ErrorState message={error} onRetry={loadCategories} />}

          {!loading && !error && (
            <div className="grid gap-4 sm:grid-cols-2">
              {categories.map((cat) => (
                <div key={cat._id} className="card p-5">
                  <h3 className="text-sm font-bold text-slate-900">{cat.name}</h3>
                  <p className="mt-1 text-xs text-slate-600">{cat.description || 'No description'}</p>
                  {cat.subcategories.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {cat.subcategories.map((sub) => (
                        <span
                          key={sub}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {sub}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
}
