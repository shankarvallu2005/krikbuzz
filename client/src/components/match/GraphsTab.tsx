import { memo } from 'react';
import { LiveAnalyticsGrid } from '../LiveAnalyticsGrid';
import { WormGraphCard } from '../WormGraphCard';
import type { MatchAnalyticsSnapshot, WormPoint } from '../../types';

const EMPTY_WORM: WormPoint[] = [];

interface GraphsTabProps {
  analytics: MatchAnalyticsSnapshot | null;
  target: number | null;
}

export const GraphsTab = memo(function GraphsTab({ analytics, target }: GraphsTabProps) {
  return (
    <div className="space-y-6">
      <WormGraphCard points={analytics?.worm ?? EMPTY_WORM} target={target} />
      <LiveAnalyticsGrid metrics={analytics?.metrics ?? null} />
    </div>
  );
});

export default GraphsTab;
