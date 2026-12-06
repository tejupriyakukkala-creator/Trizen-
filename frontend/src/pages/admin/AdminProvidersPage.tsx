import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  CheckCircle2,
  Download,
  Eye,
  Filter,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { Pagination } from '@/components/common/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/common/States';
import { adminService } from '@/services/adminService';
import { providerService } from '@/services/providerService';
import { extractApiError } from '@/services/api';
import { AdminProviderListItem, Category, PaginationMeta } from '@/types';
import { formatDate } from '@/utils/formatters';

export function AdminProvidersPage({ queueMode = false }: { queueMode?: boolean }) {
  const [items, setItems] = useState<AdminProviderListItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(queueMode ? 'Pending' : '');
  const [category, setCategory] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Export & Bulk Review
  const [exporting, setExporting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<'under_review' | 'approve' | 'reject' | null>(null);
  const [bulkRemarks, setBulkRemarks] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  useEffect(() => {
    setStatus(queueMode ? 'Pending' : '');
    setPage(1);
  }, [queueMode]);

  useEffect(() => {
    providerService
      .getCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetcher = queueMode ? adminService.listApplications : adminService.listProviders;
      const res = await fetcher({
        page,
        limit,
        search: search.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy,
        sortOrder,
      });
      setItems(res.items);
      setPagination(res.pagination);
      setSelectedIds([]);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load providers.'));
    } finally {
      setLoading(false);
    }
  }, [queueMode, page, limit, search, status, category, dateFrom, dateTo, sortBy, sortOrder]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProviders();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadProviders]);

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus(queueMode ? 'Pending' : '');
    setCategory('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await adminService.exportProvidersCsv({
        search: search.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy,
        sortOrder,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `servicehub-providers-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Provider records exported to CSV.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to export CSV.'));
    } finally {
      setExporting(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === items.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.providerId));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const confirmBulkReview = async () => {
    if (!bulkAction || selectedIds.length === 0) return;
    if (bulkAction === 'reject' && bulkRemarks.trim().length < 10) {
      toast.error('Rejection remarks must be at least 10 characters.');
      return;
    }
    setBulkSubmitting(true);
    try {
      const res = await adminService.bulkReview({
        providerIds: selectedIds,
        action: bulkAction,
        remarks: bulkRemarks.trim(),
      });
      toast.success(res.message || 'Bulk review completed.');
      setBulkAction(null);
      setBulkRemarks('');
      await loadProviders();
    } catch (err) {
      toast.error(extractApiError(err, 'Bulk review failed.'));
    } finally {
      setBulkSubmitting(false);
    }
  };

  return (
    <PortalLayout
      title={queueMode ? 'Applications Queue' : 'Provider Management'}
      subtitle={
        queueMode
          ? 'Review pending, under-review, and resubmitted service provider applications'
          : 'Search, filter, and audit all registered service providers'
      }
    >
      <div className="space-y-5">
        {/* Filter Bar */}
        <div className="card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Filter className="h-3.5 w-3.5" /> Search & Filters
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={exporting}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? 'Exporting...' : 'Export CSV'}
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Reset Filters
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name, email, business, category, or location..."
                className="input-field pl-10"
              />
            </div>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="input-field"
            >
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Pending">Pending</option>
              <option value="Under Review">Under Review</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="input-field"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                aria-label="Registered from"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="input-field text-xs px-2"
              />
              <input
                type="date"
                aria-label="Registered to"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="input-field text-xs px-2"
              />
            </div>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="card flex flex-wrap items-center justify-between gap-3 border-indigo-200 bg-indigo-50/70 px-5 py-3 dark:border-indigo-800 dark:bg-indigo-950/60">
            <p className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
              {selectedIds.length} provider(s) selected
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBulkAction('under_review')}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Eye className="h-3.5 w-3.5" /> Mark Under Review
              </button>
              <button
                type="button"
                onClick={() => setBulkAction('approve')}
                className="btn-success px-3 py-1.5 text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Bulk Approve
              </button>
              <button
                type="button"
                onClick={() => setBulkAction('reject')}
                className="btn-danger px-3 py-1.5 text-xs"
              >
                <XCircle className="h-3.5 w-3.5" /> Bulk Reject
              </button>
            </div>
          </div>
        )}

        {/* Content */}
        {loading && (
          <div className="space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}

        {!loading && error && <ErrorState message={error} onRetry={loadProviders} />}

        {!loading && !error && items.length === 0 && (
          <EmptyState
            icon={Users}
            title="No matching providers found"
            description="Try clearing or adjusting your search query, status filter, or date range."
            action={
              <button type="button" onClick={resetFilters} className="btn-secondary text-xs">
                Clear Filters
              </button>
            }
          />
        )}

        {!loading && !error && items.length > 0 && (
          <>
            {/* Desktop Table */}
            <div className="card hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="w-10 px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label="Select all providers"
                          checked={items.length > 0 && selectedIds.length === items.length}
                          onChange={toggleSelectAll}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                        />
                      </th>
                      <th className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('name')}
                          className="inline-flex items-center gap-1 hover:text-slate-800"
                        >
                          Provider <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-5 py-3.5">Contact</th>
                      <th className="px-5 py-3.5">Service Categories</th>
                      <th className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('createdAt')}
                          className="inline-flex items-center gap-1 hover:text-slate-800"
                        >
                          Registered <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => toggleSort('status')}
                          className="inline-flex items-center gap-1 hover:text-slate-800"
                        >
                          Status <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item) => (
                      <tr key={item.providerId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="px-4 py-4">
                          <input
                            type="checkbox"
                            aria-label={`Select ${item.name}`}
                            checked={selectedIds.includes(item.providerId)}
                            onChange={() => toggleSelectOne(item.providerId)}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {item.profilePhotoUrl ? (
                              <img
                                src={item.profilePhotoUrl}
                                alt={item.name}
                                className="h-9 w-9 rounded-xl object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-xs font-bold text-indigo-700">
                                {item.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-slate-900">{item.name}</p>
                              <p className="text-xs text-slate-500">
                                {item.businessName || item.professionalTitle || 'Draft profile'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs">
                          <p className="font-medium text-slate-800">{item.email}</p>
                          <p className="text-slate-500">{item.phone}</p>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap gap-1">
                            {item.serviceCategories.length > 0 ? (
                              item.serviceCategories.slice(0, 2).map((c) => (
                                <span
                                  key={c}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  {c}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400">Not selected</span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">
                          <p>{formatDate(item.registeredAt)}</p>
                          <p className="text-[11px] text-slate-400">
                            {item.documentCount} doc(s) • {item.profileCompletion}%
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Link
                            to={`/admin/providers/${item.providerId}`}
                            className="btn-secondary px-3 py-1.5 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {items.map((item) => (
                <div key={item.providerId} className="card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.email}</p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <p>
                      <strong>Business:</strong> {item.businessName || 'Not set'}
                    </p>
                    <p>
                      <strong>Categories:</strong>{' '}
                      {item.serviceCategories.join(', ') || 'None'}
                    </p>
                    <p>
                      <strong>Registered:</strong> {formatDate(item.registeredAt)} •{' '}
                      {item.documentCount} doc(s)
                    </p>
                  </div>
                  <Link
                    to={`/admin/providers/${item.providerId}`}
                    className="btn-secondary w-full text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect & Review
                  </Link>
                </div>
              ))}
            </div>

            {/* Pagination */}
            <Pagination
              page={pagination.page}
              limit={pagination.limit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              onPageChange={(nextPage) => setPage(nextPage)}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          </>
        )}
      </div>

      <ConfirmModal
        open={bulkAction !== null}
        title={
          bulkAction === 'approve'
            ? `Bulk Approve ${selectedIds.length} Application(s)?`
            : bulkAction === 'reject'
            ? `Bulk Reject ${selectedIds.length} Application(s)?`
            : `Mark ${selectedIds.length} Application(s) Under Review?`
        }
        description="Only eligible applications meeting completeness rules will be updated; ineligible rows will be safely skipped."
        variant={bulkAction === 'approve' ? 'success' : bulkAction === 'reject' ? 'danger' : 'primary'}
        confirmLabel="Run Bulk Action"
        loading={bulkSubmitting}
        onConfirm={confirmBulkReview}
        onCancel={() => {
          setBulkAction(null);
          setBulkRemarks('');
        }}
      >
        {bulkAction === 'reject' && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Mandatory Rejection Remarks *
            </label>
            <textarea
              rows={3}
              value={bulkRemarks}
              onChange={(e) => setBulkRemarks(e.target.value)}
              placeholder="Explain why these applications require updates (min 10 chars)..."
              className="input-field"
            />
          </div>
        )}
      </ConfirmModal>
    </PortalLayout>
  );
}
