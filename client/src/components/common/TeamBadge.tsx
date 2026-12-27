import { memo } from 'react';
import { resolveTeamShort, TEAM_COLORS } from './teamTheme';

function renderFlagSvg(code: string, className: string) {
  switch (code) {
    case 'IND':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="5.34" fill="#FF9933" />
          <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.66" width="24" height="5.34" fill="#138808" />
          <circle cx="12" cy="8" r="2" fill="none" stroke="#1D4ED8" strokeWidth="0.9" />
        </svg>
      );
    case 'AUS':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#00008B" />
          <rect width="10" height="8" fill="#00247D" />
          <path d="M0 0L10 8M10 0L0 8" stroke="#FFFFFF" strokeWidth="1.6" />
          <path d="M5 0V8M0 4H10" stroke="#CF142B" strokeWidth="1.8" />
          <circle cx="17" cy="4" r="1.1" fill="#FFFFFF" />
          <circle cx="19.5" cy="7.5" r="1.1" fill="#FFFFFF" />
          <circle cx="15" cy="11.5" r="1.1" fill="#FFFFFF" />
          <circle cx="6.5" cy="12" r="1.5" fill="#FFFFFF" />
        </svg>
      );
    case 'ENG':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect x="10" width="4" height="16" fill="#CE1124" />
          <rect y="6" width="24" height="4" fill="#CE1124" />
        </svg>
      );
    case 'PAK':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#01411C" />
          <rect width="6" height="16" fill="#FFFFFF" />
          <circle cx="15" cy="8" r="4" fill="#FFFFFF" />
          <circle cx="16.2" cy="7.4" r="3.4" fill="#01411C" />
        </svg>
      );
    case 'SA':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="8" fill="#E03C31" />
          <rect y="8" width="24" height="8" fill="#001489" />
          <path d="M0 0L11 8L0 16" fill="#007749" />
          <path d="M0 2L8 8L0 14" fill="#000000" stroke="#FFB81C" strokeWidth="1" />
          <rect x="10" y="6.2" width="14" height="3.6" fill="#007749" />
        </svg>
      );
    case 'NZ':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#00247D" />
          <path d="M0 0L10 8M10 0L0 8" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M5 0V8M0 4H10" stroke="#CC142B" strokeWidth="1.6" />
          <circle cx="18" cy="4" r="1.2" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
          <circle cx="18" cy="12" r="1.2" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
          <circle cx="15.5" cy="7.5" r="1.1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
          <circle cx="20.5" cy="7.5" r="1.1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.5" />
        </svg>
      );
    case 'SL':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#FFBE29" />
          <rect x="1" y="1.5" width="3.5" height="13" fill="#00534E" />
          <rect x="4.5" y="1.5" width="3.5" height="13" fill="#EB7400" />
          <rect x="9" y="1.5" width="13.5" height="13" fill="#8D153A" />
        </svg>
      );
    case 'BAN':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#006A4E" />
          <circle cx="10.5" cy="8" r="4.5" fill="#F42A41" />
        </svg>
      );
    case 'IRE':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="8" height="16" fill="#169B62" />
          <rect x="8" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" width="8" height="16" fill="#FF883E" />
        </svg>
      );
    case 'USA':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          {[0, 3, 6, 9, 12, 14].map((y) => (
            <rect key={y} y={y} width="24" height="1.5" fill="#B22234" />
          ))}
          <rect width="10" height="8.5" fill="#3C3B6E" />
        </svg>
      );
    case 'AFG':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="8" height="16" fill="#111827" />
          <rect x="8" width="8" height="16" fill="#DC2626" />
          <rect x="16" width="8" height="16" fill="#15803D" />
          <circle cx="12" cy="8" r="2.2" fill="none" stroke="#FFFFFF" strokeWidth="0.9" />
        </svg>
      );
    case 'WI':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#7F1D1D" />
          <path d="M12 3L14.5 11H9.5Z" fill="#FBBF24" />
          <circle cx="12" cy="11.8" r="2.2" fill="#FBBF24" />
        </svg>
      );
    case 'ZIM':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="2.3" fill="#006400" />
          <rect y="2.3" width="24" height="2.3" fill="#FFD200" />
          <rect y="4.6" width="24" height="2.3" fill="#D40000" />
          <rect y="6.9" width="24" height="2.2" fill="#000000" />
          <rect y="9.1" width="24" height="2.3" fill="#D40000" />
          <rect y="11.4" width="24" height="2.3" fill="#FFD200" />
          <rect y="13.7" width="24" height="2.3" fill="#006400" />
          <polygon points="0,0 9,8 0,16" fill="#FFFFFF" stroke="#000000" strokeWidth="0.6" />
        </svg>
      );
    case 'SCO':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#005EB8" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
        </svg>
      );
    case 'NED':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="5.34" fill="#AE1C28" />
          <rect y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect y="10.66" width="24" height="5.34" fill="#21468B" />
        </svg>
      );
    case 'NAM':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <polygon points="0,0 24,0 0,16" fill="#003580" />
          <polygon points="24,0 24,16 0,16" fill="#009543" />
          <path d="M0 16L24 0" stroke="#FFFFFF" strokeWidth="4" />
          <path d="M0 16L24 0" stroke="#D21034" strokeWidth="2.4" />
          <circle cx="5.5" cy="4.5" r="2" fill="#FFCE00" />
        </svg>
      );
    case 'NEP':
      return (
        <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <polygon points="2,1 14,7.5 6,7.5 15,15 2,15" fill="#DC143C" stroke="#003893" strokeWidth="1.2" />
        </svg>
      );
    default:
      return null;
  }
}

interface TeamBadgeProps {
  team: string;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  label?: string;
}

export const TeamBadge = memo(function TeamBadge({
  team,
  size = 'md',
  showLabel = false,
  label,
}: TeamBadgeProps) {
  const code = resolveTeamShort(team);
  const colors = TEAM_COLORS[code] ?? { primary: '#334155', secondary: '#94A3B8' };
  const flag = renderFlagSvg(
    code,
    size === 'sm'
      ? 'h-3.5 w-5 rounded-[3px] border border-slate-200 dark:border-slate-700 shrink-0'
      : size === 'lg'
        ? 'h-7 w-10 rounded-[5px] border border-slate-200 dark:border-slate-700 shrink-0'
        : 'h-4 w-6 rounded-[4px] border border-slate-200 dark:border-slate-700 shrink-0',
  );

  const badge = flag ?? (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-md font-extrabold text-white ${
        size === 'sm'
          ? 'h-5 w-7 text-[9px]'
          : size === 'lg'
            ? 'h-10 w-10 text-[12px] rounded-xl'
            : 'h-6 w-8 text-[10px]'
      }`}
      style={{
        backgroundColor: colors.primary,
        boxShadow: `inset 0 -2px 0 ${colors.secondary}`,
      }}
      aria-hidden="true"
    >
      {code.slice(0, 3)}
    </span>
  );

  if (!showLabel) return badge;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {badge}
      <span className="truncate">{label ?? team}</span>
    </span>
  );
});
