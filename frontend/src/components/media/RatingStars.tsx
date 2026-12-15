import React, { useState } from 'react';
import { Star } from 'lucide-react';

interface RatingStarsProps {
 rating: number | null | undefined;
 onRate: (rating: number) => void;
 readonly?: boolean;
 size?: number;
 activeColor?: string;
 outlineColor?: string;
 hideValue?: boolean;
 gap?: number;
}

export default function RatingStars({ rating, onRate, readonly = false, hideValue = false, gap = 4, size = 18, activeColor = 'var(--accent-star)', outlineColor }: RatingStarsProps) {
 const [hoverRating, setHoverRating] = useState<number | null>(null);

 const currentRating = hoverRating !== null ? hoverRating : (rating || 0);

 return (
  <div
   style={{
    display: 'flex',
    gap: `${gap}px`,
    alignItems: 'center',
    cursor: readonly ? 'default' : 'pointer'
   }}
   onMouseLeave={() => !readonly && setHoverRating(null)}
  >
   {[1, 2, 3, 4, 5].map((star) => {
    const isFullyFilled = star <= Math.floor(currentRating);
    const isPartiallyFilled = star === Math.ceil(currentRating) && (currentRating % 1) !== 0;
    const fillPercentage = isPartiallyFilled ? (currentRating % 1) * 100 : 0;
    const isHoveredOrFilled = star <= Math.ceil(currentRating);

    return (
     <div
      key={star}
      style={{
       position: 'relative',
       width: size,
       height: size,
       transition: 'transform 0.2s ease',
       transform: isHoveredOrFilled ? 'scale(1.1)' : 'scale(1)'
      }}
      onMouseEnter={() => !readonly && setHoverRating(star)}
      onClick={(e) => {
       e.stopPropagation();
       if (!readonly && onRate) {
        onRate(rating === star ? 0 : star);
        setHoverRating(null);
       }
      }}
     >
      <Star
       size={size}
       fill="none"
       strokeWidth={outlineColor ? 1 : 2}
       style={{
        color: outlineColor || 'var(--colors-text-muted)',
        position: 'absolute',
        top: 0,
        left: 0
       }}
      />
      {(isFullyFilled || isPartiallyFilled) && (
       <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: isFullyFilled ? '100%' : `${fillPercentage}%`,
        height: '100%',
        overflow: 'hidden'
       }}>
        <Star
         size={size}
         fill={activeColor}
         strokeWidth={outlineColor ? 1 : 2}
         style={{
          color: activeColor,
          minWidth: size
         }}
        />
       </div>
      )}
     </div>
    );
   })}
   {rating != null && readonly && !hideValue && (
    <span style={{ marginLeft: '8px', color: 'var(--colors-text-muted)', fontSize: `${Math.max(12, size * 0.7)}px`, fontWeight: 'bold', fontFamily: 'var(--font-sans)' }}>
     {rating.toFixed(1)}
    </span>
   )}
  </div>
 );
}
