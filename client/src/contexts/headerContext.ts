import { createContext, useContext } from 'react';
import type { ConnectionStatus } from '../types';

export interface HeaderMatchMeta {
  title: string;
  isLive: boolean;
  status: ConnectionStatus;
  lastSeq: number;
}

export interface HeaderContextValue {
  matchMeta: HeaderMatchMeta | null;
  setMatchMeta: (meta: HeaderMatchMeta | null) => void;
}

export const HeaderContext = createContext<HeaderContextValue | null>(null);

export function useHeaderMeta(): HeaderContextValue {
  const ctx = useContext(HeaderContext);
  if (!ctx) throw new Error('useHeaderMeta must be used within HeaderProvider');
  return ctx;
}
