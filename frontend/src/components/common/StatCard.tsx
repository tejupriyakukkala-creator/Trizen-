import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconClassName?: string;
  valueClassName?: string;
}

export function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  iconClassName = 'text-indigo-600',
  valueClassName = 'text-slate-900 dark:text-white',
}: StatCardProps) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
        <span className="text-xs font-bold uppercase tracking-wider">{label}</span>
        <Icon className={`h-4 w-4 ${iconClassName}`} />
      </div>
      <p className={`mt-2 text-3xl font-extrabold ${valueClassName}`}>{value}</p>
      {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
    </div>
  );
}
