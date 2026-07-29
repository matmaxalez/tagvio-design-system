'use client';

import { useId } from 'react';

/** The tagv.io tag mark: a rotated rounded square with a circular eyelet, filled with the brand gradient. */
export function LogoMark({ size = 30, className = '' }: { size?: number; className?: string }) {
  const uid = useId();
  const gradId = `tagGrad-${uid}`;
  const maskId = `holeMask-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" className={`flex-none ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#3882F6" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <mask id={maskId}>
          <rect x="0" y="0" width="200" height="200" fill="white" />
          <circle cx="72" cy="72" r="19" fill="black" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <rect x="42" y="42" width="116" height="116" rx="28" fill={`url(#${gradId})`} transform="rotate(45 100 100)" />
      </g>
    </svg>
  );
}

/** Full lockup: mark + "tagv.io" wordmark. Pass `dark` to force the light-on-dark
 * treatment on a surface that's always dark (e.g. the sidebar); otherwise the
 * wordmark follows the app's light/dark theme automatically. */
export function Logo({
  size = 30,
  wordmarkClassName = "font-display font-bold text-[19px] tracking-[-.02em]",
  dark = false,
}: {
  size?: number;
  wordmarkClassName?: string;
  dark?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-[10px] ${dark ? 'text-white' : 'text-[#0B1020] dark:text-white'}`}>
      <LogoMark size={size} />
      <span className={wordmarkClassName}>
        tagv<span className="text-[#A855F7]">.io</span>
      </span>
    </span>
  );
}
