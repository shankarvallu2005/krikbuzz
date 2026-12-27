import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  durationMs?: number;
  className?: string;
  highlightClassName?: string;
}

/**
 * Smoothly interpolates numeric updates (e.g. 184 → 185 → 186 → 188) using rAF
 * and briefly pulses a highlight class when the value changes.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 450,
  className = '',
  highlightClassName = 'text-buzz',
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(value);
  const [pulsing, setPulsing] = useState(false);
  const prevRef = useRef(value);
  const rafRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === value) return;
    prevRef.current = value;

    setPulsing(true);
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setPulsing(false), durationMs + 320);

    const startTime = performance.now();
    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (value - startVal) * eased;
      setDisplay(decimals === 0 ? Math.round(next) : Number(next.toFixed(decimals)));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setDisplay(value);
      }
    };

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, decimals, durationMs]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const formatted = decimals === 0 ? String(display) : display.toFixed(decimals);

  return (
    <span className={`tabular-nums transition-colors duration-300 ${className} ${pulsing ? highlightClassName : ''}`}>
      {formatted}
    </span>
  );
}
