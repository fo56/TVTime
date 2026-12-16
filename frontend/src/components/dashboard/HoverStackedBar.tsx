"use client";

/**
 * Thin stacked bar with a legend underneath, used by the dashboard stats.
 * Hovering a segment shows its share as a percentage that follows the cursor.
 * Purely presentational: values and colours (pastel accent tokens) come from
 * the caller. The legend carries every number, so nothing depends on hover.
 */
import React, { useRef, useState } from 'react';

export interface HoverStackedBarItem {
 label: string;
 numericValue: number;
 displayValue: string | number;
 /** A CSS colour, normally a pastel accent token such as var(--accent-blue). */
 color: string;
}

export interface HoverStackedBarProps {
 items: HoverStackedBarItem[];
}

export default function HoverStackedBar({ items }: HoverStackedBarProps) {
 const total = items.reduce((sum, item) => sum + item.numericValue, 0);
 const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
 const [mouseX, setMouseX] = useState(0);
 const containerRef = useRef<HTMLDivElement>(null);

 const handleMouseMove = (e: React.MouseEvent, idx: number) => {
  if (!containerRef.current) return;
  setMouseX(e.clientX - containerRef.current.getBoundingClientRect().left);
  setHoveredIdx(idx);
 };

 return (
  <div className="stacked-bar">
   <div
    ref={containerRef}
    className="bar-grow stacked-bar-track"
    onMouseLeave={() => setHoveredIdx(null)}
    aria-hidden="true"
   >
    {items.map((item, idx) => item.numericValue === 0 ? null : (
     <div
      key={item.label}
      className="stacked-bar-segment"
      data-hovered={hoveredIdx === idx}
      onMouseMove={(e) => handleMouseMove(e, idx)}
      style={{ width: `${(item.numericValue / total) * 100}%`, backgroundColor: item.color }}
     />
    ))}

    {/* Follows the cursor on X instantly; only opacity and lift animate */}
    <div className="t-caption stacked-bar-tip" data-visible={hoveredIdx !== null} style={{ left: mouseX }}>
     {hoveredIdx !== null ? `${Math.round((items[hoveredIdx].numericValue / total) * 100)}%` : ''}
    </div>
   </div>

   <ul className="stacked-bar-legend">
    {items.map(item => (
     <li key={item.label} className="stacked-bar-legend-row">
      <span className="t-body-sm stacked-bar-legend-label">
       <span className="stacked-bar-dot" style={{ backgroundColor: item.color }} aria-hidden="true" />
       {item.label}
      </span>
      <span className="t-body-sm stacked-bar-legend-value">{item.displayValue}</span>
     </li>
    ))}
   </ul>
  </div>
 );
}
