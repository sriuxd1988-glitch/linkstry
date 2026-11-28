'use client';

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { ArrowUpRight } from 'lucide-react';

export interface NexsasButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  href?: string;
  variant?: 'primary' | 'secondary' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  arrow?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function NexsasButton({
  href,
  variant = 'primary',
  size = 'md',
  arrow = true,
  children,
  className,
  ...props
}: NexsasButtonProps) {
  const baseClasses =
    'group relative inline-flex items-center justify-between gap-3 sm:gap-4 rounded-full font-medium transition-all duration-300 ease-out select-none cursor-pointer whitespace-nowrap active:scale-[0.98]';

  const sizeClasses = {
    sm: 'h-10 pl-4 pr-1.5 py-1 text-xs',
    md: 'h-12 pl-6 pr-1.5 py-1 text-sm sm:text-base',
    lg: 'h-14 pl-7 pr-2 py-1.5 text-base sm:text-lg',
  }[size];

  const variantClasses = {
    primary:
      'bg-[#864FFE] text-white hover:bg-[#723be8] shadow-[0_2px_10px_rgba(134,79,254,0.35)] hover:shadow-[0_6px_22px_rgba(134,79,254,0.45)] hover:-translate-y-0.5 border border-[#864FFE]',
    secondary:
      'bg-white text-black hover:bg-[#F8F9FC] border border-[#DFE4EB] dark:bg-[#12111D] dark:text-white dark:border-[#2D2A4A] dark:hover:bg-[#1A182E] shadow-[0_2px_6px_rgba(0,0,0,0.04)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.08)] hover:-translate-y-0.5',
    dark:
      'bg-[#0F0C20] text-white hover:bg-[#1A1535] border border-[#2D2555] shadow-[0_2px_10px_rgba(15,12,32,0.3)] hover:-translate-y-0.5',
  }[variant];

  const iconBoxSize = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-10 h-10',
  }[size];

  const iconBoxClasses = cn(
    'relative flex shrink-0 items-center justify-center rounded-full overflow-hidden transition-transform duration-500 ease-out group-hover:scale-105',
    iconBoxSize,
    variant === 'primary'
      ? 'bg-gradient-to-b from-white to-[#F0F2F6] text-black shadow-sm'
      : variant === 'secondary'
      ? 'bg-gradient-to-b from-white to-[#F0F2F6] text-black shadow-sm dark:from-[#2D2A4A] dark:to-[#1A182E] dark:text-white'
      : 'bg-gradient-to-b from-[#2A2350] to-[#161230] text-white shadow-sm'
  );

  const content = (
    <>
      <span className="font-semibold tracking-tight">{children}</span>
      {arrow && (
        <span className={iconBoxClasses} aria-hidden>
          {/* Primary arrow: slides up-right and exits */}
          <ArrowUpRight className="h-4 w-4 transition-transform duration-500 ease-in-out group-hover:translate-x-[150%] group-hover:-translate-y-[150%]" />
          {/* Secondary arrow: staged bottom-left, slides in to center on hover */}
          <ArrowUpRight className="absolute h-4 w-4 -translate-x-[150%] translate-y-[150%] transition-transform duration-500 ease-in-out group-hover:translate-x-0 group-hover:translate-y-0" />
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn(baseClasses, sizeClasses, variantClasses, className)}>
        {content}
      </Link>
    );
  }

  return (
    <button className={cn(baseClasses, sizeClasses, variantClasses, className)} {...props}>
      {content}
    </button>
  );
}

export function NexsasSectionBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('inline-flex items-center justify-center gap-2.5 mb-4', className)}>
      <span className="w-8 h-[1px] bg-[#DFE4EB] dark:bg-[#2D2A4A]" />
      <span className="text-[#864FFE] text-sm font-bold">★</span>
      <span className="text-xs sm:text-[13px] font-bold uppercase tracking-[0.14em] text-foreground/90">
        {children}
      </span>
      <span className="w-8 h-[1px] bg-[#DFE4EB] dark:bg-[#2D2A4A]" />
    </div>
  );
}
