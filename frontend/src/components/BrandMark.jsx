import React from 'react';

export default function BrandMark({ size = 'md', dark = false }) {
  const dims = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const iconDims = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-[18px] h-[18px]';

  return (
    <div
      className={`${dims} rounded-lg flex items-center justify-center shrink-0 ${
        dark
          ? 'bg-brand-500/15 text-brand-200 ring-1 ring-inset ring-brand-500/30'
          : 'bg-ink-900 text-white'
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={iconDims}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 12v1" />
        <path d="M8 8v8" />
        <path d="M12 5v14" />
        <path d="M16 9v6" />
        <path d="M20 11v2" />
      </svg>
    </div>
  );
}
