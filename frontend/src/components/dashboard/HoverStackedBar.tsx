"use client";

import React, { useState, useRef } from 'react';

export interface HoverStackedBarItem {
  label: string;
  numericValue: number;
  displayValue: string | number;
  color: string;
}

export interface HoverStackedBarProps {
  items: HoverStackedBarItem[];
  stackedLegend?: boolean;
}

export default function HoverStackedBar({ items, stackedLegend }: HoverStackedBarProps) {
  const total = items.reduce((sum, item) => sum + item.numericValue, 0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mouseX, setMouseX] = useState<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent, idx: number) => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      // Calculate mouse X relative to the container
      setMouseX(e.clientX - rect.left);
      setHoveredIdx(idx);
    }
  };

  return (
    <div style={{ marginBottom: '4px', marginTop: '20px' }}>
      <div 
        ref={containerRef}
        style={{
          display: 'flex',
          width: '100%',
          height: '8px',
          borderRadius: '4px',
          gap: '2px',
          marginBottom: '8px',
          position: 'relative'
        }}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {items.map((item, idx) => {
          if (item.numericValue === 0) return null;
          const pct = (item.numericValue / total) * 100;
          const isHovered = hoveredIdx === idx;
          
          return (
            <div 
              key={idx}
              onMouseMove={(e) => handleMouseMove(e, idx)}
              style={{
                width: `${pct}%`,
                backgroundColor: item.color,
                borderRadius: '3px',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), filter 0.2s',
                cursor: 'pointer',
                transform: isHovered ? 'scaleY(1.4)' : 'scaleY(1)',
                filter: isHovered ? 'brightness(1.05)' : 'none',
                zIndex: isHovered ? 10 : 1,
                position: 'relative'
              }}
            />
          );
        })}
        
        {/* Floating Tooltip that follows cursor */}
        <div 
          className="t-caption"
          style={{
            position: 'absolute',
            left: `${mouseX}px`,
            bottom: '100%',
            transform: `translateX(-50%) translateY(${hoveredIdx !== null ? '-12px' : '-4px'})`,
            color: 'var(--colors-ink)',
            fontWeight: 500,
            opacity: hoveredIdx !== null ? 1 : 0,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            // Only transition opacity and Y transform, not X so it instantly follows cursor
            transition: 'opacity 0.15s ease, transform 0.15s ease',
            zIndex: 20
          }}
        >
          {hoveredIdx !== null ? `${Math.round((items[hoveredIdx].numericValue / total) * 100)}%` : ''}
        </div>
      </div>
      
      {/* Legend */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        {items.map((item, idx) => {
          if (item.numericValue === 0) return null;
          
          if (stackedLegend) {
            return (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div className="t-body-sm" style={{ display: 'flex', alignItems: 'center', color: 'var(--colors-ink)', opacity: 0.8 }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color, marginRight: '8px' }}></span>
                  {item.label}
                </div>
                <div className="t-body-sm" style={{ fontWeight: 500, paddingLeft: '16px' }}>
                  {item.displayValue}
                </div>
              </div>
            );
          }

          return (
            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="t-body-sm" style={{ display: 'flex', alignItems: 'center', color: 'var(--colors-ink)', opacity: 0.8 }}>
                <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: item.color, marginRight: '8px' }}></span>
                {item.label}
              </div>
              <div className="t-body-sm" style={{ fontWeight: 500 }}>
                {item.displayValue}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
