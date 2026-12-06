import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ExternalLink } from 'lucide-react';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState, ErrorState, Skeleton } from '@/components/common/States';
import { adminService } from '@/services/adminService';
import { extractApiError } from '@/services/api';
import { ApplicationStatus } from '@/types';
import { formatDateTime } from '@/utils/formatters';

interface ActivityEntry {
  _id: string;
  applicationId: string;
  providerId: string;
  providerName: string;
  businessName: string;
  action: string;
  statusFrom: ApplicationStatus;
  statusTo: ApplicationStatus;
  reviewerName: string;
  remarks: string;
  timestamp: string;
}

export function AdminActivityPage() {
  const [logs, setLogs] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminService.getActivityLogs(50);
      setLogs(data);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load activity logs.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <PortalLayout
      title="Audit & Activity Logs"
      subtitle="Chronological history of provider submissions, resubmissions, and administrator review actions"
    >
      {loading && <Skeleton className="h-80 w-full" />}
      {!loading && error && <ErrorState message={error} onRetry={loadLogs} />}
      {!loading && !error && logs.length === 0 && (
        <EmptyState
          icon={Activity}
          title="No activity recorded yet"
          description="Application submissions and administrator review decisions will appear in this audit feed."
        />
      )}

      {!loading && !error && logs.length > 0 && (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {logs.map((entry) => (
            <div
              key={entry._id}
              className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {entry.providerName}
                  </span>
                  {entry.businessName && (
                    <span className="text-xs text-slate-500">({entry.businessName})</span>
                  )}
                  <StatusBadge status={entry.statusTo} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Action: <strong className="capitalize">{entry.action.replace('_', ' ')}</strong>{' '}
                  ({entry.statusFrom} → {entry.statusTo}) by <strong>{entry.reviewerName}</strong>
                </p>
                {entry.remarks && (
                  <p className="text-xs italic text-slate-500">Remarks: "{entry.remarks}"</p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">{formatDateTime(entry.timestamp)}</span>
                <Link
                  to={`/admin/providers/${entry.providerId}`}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Open <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </PortalLayout>
  );
}
