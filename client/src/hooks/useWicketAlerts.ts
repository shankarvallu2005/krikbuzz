import { useCallback, useEffect, useRef, useState } from 'react';
import type { Ball } from '../types';

const STORAGE_KEY = 'kb_wicket_alerts';

function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

function readInitialEnabled(): boolean {
  if (!isNotificationSupported()) return false;
  if (window.Notification.permission !== 'granted') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function useWicketAlerts(matchTitle: string, balls: Ball[], hydrated: boolean) {
  const supported = isNotificationSupported();
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    supported ? window.Notification.permission : 'denied',
  );
  const [enabled, setEnabled] = useState<boolean>(readInitialEnabled);
  const seededRef = useRef(false);
  const lastSeenSeqRef = useRef(0);

  // Seed lastSeenSeq on initial hydration so historical wickets never spam on page load.
  useEffect(() => {
    if (!hydrated || seededRef.current) return;
    seededRef.current = true;
    const latest = balls[balls.length - 1];
    lastSeenSeqRef.current = latest?.seq ?? 0;
  }, [hydrated, balls]);

  // Notify on newly arrived wickets only.
  useEffect(() => {
    if (!seededRef.current || !enabled || !supported) {
      const latest = balls[balls.length - 1];
      if (latest && latest.seq > lastSeenSeqRef.current) {
        lastSeenSeqRef.current = latest.seq;
      }
      return;
    }

    const freshWickets = balls.filter((b) => b.seq > lastSeenSeqRef.current && b.wicket);
    const latest = balls[balls.length - 1];
    if (latest && latest.seq > lastSeenSeqRef.current) {
      lastSeenSeqRef.current = latest.seq;
    }

    for (const ball of freshWickets) {
      const title = `WICKET! ${matchTitle}`;
      const body = `${ball.batsman} (${ball.wicketType || 'out'}) b ${ball.bowler} — ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} (${ball.scoreAfter.overs} ov)`;

      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        void navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(title, { body, icon: '/icon.svg', tag: `wicket-${ball.matchId}-${ball.seq}` }))
          .catch(() => {
            new window.Notification(title, { body, icon: '/icon.svg' });
          });
      } else {
        try {
          new window.Notification(title, { body, icon: '/icon.svg' });
        } catch {
          // Ignore browser restrictions on foreground Notification construction.
        }
      }
    }
  }, [balls, enabled, matchTitle, supported]);

  const toggleAlerts = useCallback(async () => {
    if (!supported) return;
    if (enabled) {
      setEnabled(false);
      try {
        window.localStorage.setItem(STORAGE_KEY, 'false');
      } catch {
        // Ignore storage errors.
      }
      return;
    }

    let nextPerm = window.Notification.permission;
    if (nextPerm === 'default') {
      nextPerm = await window.Notification.requestPermission();
    }
    setPermission(nextPerm);
    const grant = nextPerm === 'granted';
    setEnabled(grant);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(grant));
    } catch {
      // Ignore storage errors.
    }
  }, [enabled, supported]);

  return { supported, permission, enabled, toggleAlerts };
}
