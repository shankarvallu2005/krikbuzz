import { memo } from 'react';
import { resolveTeamShort, TEAM_COLORS } from './teamTheme';

interface PlayerAvatarProps {
  name: string;
  team: string;
  jerseyNumber?: number;
  size?: 'sm' | 'md' | 'lg';
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const PlayerAvatar = memo(function PlayerAvatar({
  name,
  team,
  jerseyNumber,
  size = 'md',
}: PlayerAvatarProps) {
  const code = resolveTeamShort(team);
  const colors = TEAM_COLORS[code] ?? { primary: '#334155', secondary: '#94A3B8' };
  const dims =
    size === 'sm'
      ? 'h-9 w-9 text-[12px]'
      : size === 'lg'
        ? 'h-16 w-16 text-[20px]'
        : 'h-11 w-11 text-[14px]';

  return (
    <div className="relative inline-flex shrink-0">
      <span
        className={`inline-flex items-center justify-center rounded-full font-extrabold text-white ${dims}`}
        style={{
          backgroundColor: colors.primary,
          boxShadow: `inset 0 -3px 0 ${colors.secondary}`,
        }}
        aria-hidden="true"
      >
        {initialsOf(name)}
      </span>
      {typeof jerseyNumber === 'number' && size !== 'sm' && (
        <span className="absolute -bottom-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-white bg-slate-900 px-1 text-[9px] font-bold tabular-nums text-white dark:border-surface">
          {jerseyNumber}
        </span>
      )}
    </div>
  );
});
