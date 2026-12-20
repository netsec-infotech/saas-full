'use client';

import React from 'react';
import Link from 'next/link';

export interface DashboardKpiCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  href?: string;
  loading?: boolean;
  trend?: string | null;
}

export default function DashboardKpiCard({
  label,
  value,
  subtitle,
  icon,
  iconBg = '#EEF2FF',
  iconColor = '#2A195C',
  href,
  loading = false,
  trend,
}: DashboardKpiCardProps) {
  const cardInner = (
    <div
      style={{
        background: '#FFFFFF',
        border: '1.5px solid #E2E8F0',
        borderRadius: 14,
        padding: '16px 18px',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        height: '100%',
        boxSizing: 'border-box',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.03)',
        transition: 'transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease',
        cursor: href ? 'pointer' : 'default',
      }}
      onMouseEnter={(e) => {
        if (!href) return;
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.borderColor = '#CBD5E1';
        e.currentTarget.style.boxShadow = '0 10px 22px rgba(42, 25, 92, 0.08)';
      }}
      onMouseLeave={(e) => {
        if (!href) return;
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.borderColor = '#E2E8F0';
        e.currentTarget.style.boxShadow = '0 1px 3px rgba(15, 23, 42, 0.03)';
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 10,
          background: iconBg,
          color: iconColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          fontSize: 17,
          fontWeight: 800,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: '#64748B',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            color: '#0F172A',
            fontFamily: "'Outfit', 'Plus Jakarta Sans', sans-serif",
            lineHeight: 1.15,
            marginTop: 4,
          }}
        >
          {loading ? '—' : value}
        </div>
        {(subtitle || trend) && (
          <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginTop: 4 }}>
            {trend ? <span style={{ color: '#059669', marginRight: 6 }}>{trend}</span> : null}
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );

  return href ? (
    <Link href={href} style={{ textDecoration: 'none', display: 'block', height: '100%' }}>
      {cardInner}
    </Link>
  ) : (
    cardInner
  );
}
