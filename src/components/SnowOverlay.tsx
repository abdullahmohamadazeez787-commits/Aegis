import { useMemo } from 'react';
import type { ThemeMode } from '../types/cloud';

interface SnowOverlayProps {
  theme: ThemeMode;
}

export function SnowOverlay({ theme }: SnowOverlayProps) {
  const flakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, idx) => ({
        id: idx,
        left: `${((idx * 37 + 5) % 96) + 2}%`,
        delay: `${((idx * 1.29) % 10).toFixed(2)}s`,
        duration: `${(10 + ((idx * 2.05) % 8)).toFixed(2)}s`,
        size: idx % 3 === 0 ? 13 : idx % 2 === 0 ? 10 : 8,
        opacity: idx % 2 === 0 ? 0.46 : 0.28,
        tint: idx % 5 === 0 ? 'rgba(254, 202, 202, 0.82)' : 'rgba(255, 245, 245, 0.82)',
      })),
    []
  );

  if (theme !== 'dark') {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-20 overflow-hidden select-none"
    >
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="snowflake-particle"
          style={{
            left: flake.left,
            animationDelay: flake.delay,
            animationDuration: flake.duration,
            fontSize: `${flake.size}px`,
            opacity: flake.opacity,
            color: flake.tint,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}
