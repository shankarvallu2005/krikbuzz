import { memo } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState = memo(function EmptyState({
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="kb-card flex flex-col items-center justify-center py-12 text-center">
      <svg
        viewBox="0 0 80 64"
        className="mb-4 h-14 w-16 text-slate-300 dark:text-slate-600"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="40" cy="32" r="24" stroke="currentColor" strokeWidth="2.5" strokeDasharray="5 4" />
        <rect x="37" y="16" width="6" height="32" rx="2" stroke="currentColor" strokeWidth="2" />
        <circle cx="52" cy="40" r="6" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="2" />
      </svg>
      <h3 className="text-[17px] font-bold text-ink dark:text-white">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-[14px] text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
});
