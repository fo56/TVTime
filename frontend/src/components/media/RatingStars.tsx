import React, { useState } from 'react';
import { Star } from 'lucide-react';

interface RatingStarsProps {
 rating: number | null | undefined;
 onRate: (rating: number) => void;
 readonly?: boolean;
 size?: number;
 activeColor?: string;
 outlineColor?: string;
}

export default function RatingStars({ rating, onRate, readonly = false, size = 18, activeColor = 'var(--colors-semantic-warning)', outlineColor }: RatingStarsProps) {
 const [hoverRating, setHoverRating] = useState<number | null>(null);

 const currentRating = hoverRating !== null ? hoverRating : (rating || 0);

 return (
  <div
   style={{
    display: 'flex',
    gap: '4px',
    alignItems: 'center',
    cursor: readonly ? 'default' : 'pointer'
   }}
   onMouseLeave={() => !readonly && setHoverRating(null)}
  >
   {[1, 2, 3, 4, 5].map((star) => (
    <Star
     key={star}
     size={size}
     fill={star <= currentRating ? activeColor : 'none'}
     color="currentColor"
     strokeWidth={outlineColor ? 1 : 2}
     style={{ 
      color: star <= currentRating ? activeColor : (outlineColor || 'var(--colors-text-muted)'),
      transition: 'all 0.2s ease', 
      transform: star <= currentRating ? 'scale(1.1)' : 'scale(1)' 
     }}
     onMouseEnter={() => !readonly && setHoverRating(star)}
     onClick={(e) => {
      e.stopPropagation();
      if (!readonly && onRate) {
       onRate(rating === star ? 0 : star);
       setHoverRating(null);
      }
     }}
    />
   ))}
   {rating != null && readonly && (
    <span style={{ marginLeft: '8px', color: 'var(--colors-text-muted)', fontSize: `${Math.max(12, size * 0.7)}px`, fontWeight: 'bold', fontFamily: 'var(--font-sans)' }}>
     {rating.toFixed(1)}
    </span>
   )}
  </div>
 );
}
