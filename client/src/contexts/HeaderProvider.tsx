import { useCallback, useState, type ReactNode } from 'react';
import { HeaderContext, type HeaderMatchMeta } from './headerContext';

export function HeaderProvider({ children }: { children: ReactNode }) {
  const [matchMeta, setMatchMetaState] = useState<HeaderMatchMeta | null>(null);

  const setMatchMeta = useCallback((meta: HeaderMatchMeta | null) => {
    setMatchMetaState((prev) => {
      if (meta === null && prev === null) return prev;
      if (
        meta &&
        prev &&
        meta.title === prev.title &&
        meta.isLive === prev.isLive &&
        meta.status === prev.status &&
        meta.lastSeq === prev.lastSeq
      ) {
        return prev;
      }
      return meta;
    });
  }, []);

  return (
    <HeaderContext.Provider value={{ matchMeta, setMatchMeta }}>
      {children}
    </HeaderContext.Provider>
  );
}
