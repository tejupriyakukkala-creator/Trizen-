import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  AreaChart,
  Area,
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Users,
  XCircle,
} from 'lucide-react';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { StatusBadge } from '@/components/common/StatusBadge';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, ErrorState, Skeleton } from '@/components/common/States';
import { adminService } from '@/services/adminService';
import { extractApiError } from '@/services/api';
import { AdminDashboardData } from '@/types';
import { formatDate } from '@/utils/formatters';

const STATUS_COLORS: Record<string, string> = {
  Draft: '#94a3b8',
  Pending: '#f59e0b',
  'Under Review': '#4f46e5',
  Approved: '#10b981',
  Rejected: '#ef4444',
};

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getDashboard();
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load admin analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <PortalLayout
      title="Administration Analytics"
      subtitle="Live onboarding telemetry, application distribution, and provider verification trends"
    >
      {loading && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      )}

      {!loading && error && <ErrorState message={error} onRetry={loadDashboard} />}

      {!loading && !error && data && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label="Total Providers"
              value={data.summary.totalProviders}
              subtitle={`${data.summary.draftApplications} in draft`}
              icon={Users}
            />
            <StatCard
              label="Pending"
              value={data.summary.pendingApplications}
              subtitle="Awaiting review"
              icon={Clock}
              iconClassName="text-amber-500"
              valueClassName="text-amber-600"
            />
            <StatCard
              label="Under Review"
              value={data.summary.underReviewApplications}
              subtitle="In progress"
              icon={Eye}
              iconClassName="text-indigo-600"
              valueClassName="text-indigo-600"
            />
            <StatCard
              label="Approved"
              value={data.summary.approvedProviders}
              subtitle="Verified providers"
              icon={CheckCircle2}
              iconClassName="text-emerald-600"
              valueClassName="text-emerald-600"
            />
            <StatCard
              label="Rejected"
              value={data.summary.rejectedApplications}
              subtitle="Requires updates"
              icon={XCircle}
              iconClassName="text-rose-600"
              valueClassName="text-rose-600"
            />
          </div>

          {/* Charts Row 1 */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Status Distribution */}
            <div className="card p-6">
              <h3 className="text-base font-bold text-slate-900">
                Application Status Distribution
              </h3>
              <p className="text-xs text-slate-500">
                Live breakdown across all onboarding lifecycle stages
              </p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.charts.statusDistribution}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={95}
                      paddingAngle={3}
                    >
                      {data.charts.statusDistribution.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Monthly Registrations */}
            <div className="card p-6">
              <h3 className="text-base font-bold text-slate-900">Monthly Registrations</h3>
              <p className="text-xs text-slate-500">
                New provider sign-ups over the last 6 months
              </p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.charts.monthlyRegistrations}>
                    <defs>
                      <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="registrations"
                      name="Registrations"
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#regGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Category Distribution */}
            <div className="card p-6">
              <h3 className="text-base font-bold text-slate-900">
                Provider Category Distribution
              </h3>
              <p className="text-xs text-slate-500">
                Top service categories selected by registered providers
              </p>
              <div className="mt-4 h-72">
                {data.charts.categoryDistribution.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    No category selections recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.charts.categoryDistribution}
                      layout="vertical"
                      margin={{ left: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis
                        dataKey="category"
                        type="category"
                        width={120}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip />
                      <Bar dataKey="count" name="Providers" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Approval vs Rejection Trends */}
            <div className="card p-6">
              <h3 className="text-base font-bold text-slate-900">
                Approval & Rejection Trends
              </h3>
              <p className="text-xs text-slate-500">
                Monthly verification decisions recorded by administrators
              </p>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.approvalTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="approved" name="Approved" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="rejected" name="Rejected" fill="#ef4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recently Registered Providers */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Recently Registered Providers
                </h3>
                <p className="text-xs text-slate-500">Latest providers joining the platform</p>
              </div>
              <Link
                to="/admin/providers"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View All Providers <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.recentProviders.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No providers registered yet"
                  description="Once service providers register, they will appear here for verification."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Provider</th>
                      <th className="px-6 py-3">Categories</th>
                      <th className="px-6 py-3">Registered</th>
                      <th className="px-6 py-3">Completion</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentProviders.map((p) => (
                      <tr key={p.providerId} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3.5">
                          <p className="font-semibold text-slate-900">{p.name}</p>
                          <p className="text-xs text-slate-500">
                            {p.businessName || p.email}
                          </p>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">
                          {p.serviceCategories.length > 0
                            ? p.serviceCategories.slice(0, 2).join(', ')
                            : '—'}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-slate-600">
                          {formatDate(p.registeredAt)}
                        </td>
                        <td className="px-6 py-3.5 text-xs font-semibold text-slate-700">
                          {p.profileCompletion}%
                        </td>
                        <td className="px-6 py-3.5">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <Link
                            to={`/admin/providers/${p.providerId}`}
                            className="btn-secondary px-3 py-1.5 text-xs"
                          >
                            Review
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
