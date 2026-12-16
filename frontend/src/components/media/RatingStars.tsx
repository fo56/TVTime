import React, { useState } from 'react';
import { Star } from 'lucide-react';

interface RatingStarsProps {
 rating: number | null | undefined;
 onRate: (rating: number) => void;
 readonly?: boolean;
 size?: number;
 activeColor?: string;
 /** Colour of unrated stars; defaults to a soft tint of the text colour */
 outlineColor?: string;
 hideValue?: boolean;
 gap?: number;
 /** Told the star under the pointer (or keyboard focus), null when it leaves. */
 onHoverChange?: (rating: number | null) => void;
}

/**
 * Five solid stars: rated ones in the pastel star colour, the rest as soft
 * grey shapes (no outlines). Hovering previews a rating; clicking the current
 * rating again clears it. Each star is a button, so ratings work by keyboard.
 */
export default function RatingStars({ rating, onRate, readonly = false, hideValue = false, gap = 4, size = 18, activeColor = 'var(--accent-star)', outlineColor, onHoverChange }: RatingStarsProps) {
 const [hoverRating, setHoverRatingState] = useState<number | null>(null);
 const setHoverRating = (value: number | null) => {
  setHoverRatingState(value);
  onHoverChange?.(value);
 };
 const currentRating = hoverRating !== null ? hoverRating : (rating || 0);
 const emptyColor = outlineColor || 'var(--rating-empty)';

 return (
  <div
   className="rating-stars"
   role={readonly ? 'img' : 'group'}
   aria-label={readonly ? `Rated ${rating ? rating.toFixed(1) : 'none'} out of 5` : 'Rate out of 5'}
   style={{ display: 'flex', gap: `${gap}px`, alignItems: 'center' }}
   onMouseLeave={() => !readonly && setHoverRating(null)}
  >
   {[1, 2, 3, 4, 5].map((star) => {
    const fill = Math.max(0, Math.min(1, currentRating - (star - 1)));
    const Tag = readonly ? 'span' : 'button';

    return (
     <Tag
      key={star}
      className="rating-star"
      data-hover={!readonly && hoverRating === star ? '' : undefined}
      {...(!readonly && {
       type: 'button' as const,
       'aria-label': `${star} star${star === 1 ? '' : 's'}`,
       'aria-pressed': rating === star,
       onMouseEnter: () => setHoverRating(star),
       onFocus: () => setHoverRating(star),
       onBlur: () => setHoverRating(null),
       onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        onRate(rating === star ? 0 : star);
        setHoverRating(null);
       },
      })}
      style={{ position: 'relative', width: size, height: size, cursor: readonly ? 'default' : 'pointer' }}
     >
      <Star size={size} fill={emptyColor} color={emptyColor} strokeWidth={1.5} strokeLinejoin="round" style={{ position: 'absolute', inset: 0 }} />
      {fill > 0 && (
       <span style={{ position: 'absolute', inset: 0, width: `${fill * 100}%`, overflow: 'hidden' }}>
        <Star size={size} fill={activeColor} color={activeColor} strokeWidth={1.5} strokeLinejoin="round" style={{ minWidth: size }} />
       </span>
      )}
     </Tag>
    );
   })}
   {rating != null && readonly && !hideValue && (
    <span style={{ marginLeft: '8px', color: 'var(--colors-text-muted)', fontSize: `${Math.max(12, size * 0.7)}px`, fontWeight: 500 }}>
     {rating.toFixed(1)}
    </span>
   )}
  </div>
 );
}
