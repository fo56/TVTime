/**
 * The "Your rating" card in the details view.
 *
 * Movies: five large stars to rate with, and the word for the rating
 * (Bad … Wow, the same five steps as TV Time's scale) that follows the
 * pointer while you choose.
 * Shows: your average as one big number with its word, and a small
 * histogram of how you rated the episodes, so a 3.3 made of 1s and 5s
 * looks different from one made of 3s.
 *
 * Presentational: the average comes from the API, rating a movie is the
 * parent's onRate. The histogram only tallies the episode ratings already in
 * the payload (regular seasons only, the same rule the API averages with).
 */
'use client';

import React, { useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import { ShowDetail } from '@/types/media';
import RatingStars from './RatingStars';
import { ratingWord } from '@/utils/labels';

const STEPS = [1, 2, 3, 4, 5] as const;

/** Episodes rated at each whole star (index 0 = 1 star), and how many in all. */
function episodeRatingCounts(show: ShowDetail): { counts: number[]; total: number } {
 const counts = [0, 0, 0, 0, 0];
 for (const season of show.seasons ?? []) {
  if (season.is_specials || season.season_number === 0) continue;
  for (const ep of season.episodes) {
   if (ep.is_special || !ep.user_rating) continue;
   const step = Math.min(5, Math.max(1, Math.round(ep.user_rating)));
   counts[step - 1] += 1;
  }
 }
 return { counts, total: counts.reduce((a, b) => a + b, 0) };
}

function ShowRating({ show }: { show: ShowDetail }) {
 const { counts, total } = useMemo(() => episodeRatingCounts(show), [show]);
 const peak = Math.max(1, ...counts);
 const avg = show.user_rating;

 if (!avg || total === 0) {
  return (
   <>
    <p className="rating-card-empty">No episode ratings yet</p>
    <p className="rating-card-note">Rate episodes in the seasons list and your average shows here.</p>
   </>
  );
 }

 return (
  <>
   <div className="rating-card-score">
    {/* Number first, out of 5: a lone star before "5.0" read as a one-star rating */}
    <span className="rating-card-number">{avg.toFixed(1)}</span>
    <span className="rating-card-outof">/ 5</span>
    <Star size={16} fill="var(--accent-star)" color="var(--accent-star)" aria-hidden="true" />
    <span className="rating-card-word">{ratingWord(avg)}</span>
   </div>
   <div className="rating-hist" role="img" aria-label={`Your episode ratings: ${STEPS.map(s => `${counts[s - 1]} at ${s} stars`).join(', ')}`}>
    {STEPS.map(s => (
     <div key={s} className="rating-hist-col" title={`${s}★ ${ratingWord(s)}: ${counts[s - 1]} episode${counts[s - 1] === 1 ? '' : 's'}`}>
      <div className="rating-hist-track">
       <div className="rating-hist-bar" data-empty={counts[s - 1] === 0 || undefined} style={{ height: `${(counts[s - 1] / peak) * 100}%` }} />
      </div>
      <span className="rating-hist-label">{s}</span>
     </div>
    ))}
   </div>
   <p className="rating-card-note">Average of {total} rated episode{total === 1 ? '' : 's'}</p>
  </>
 );
}

function MovieRating({ rating, onRate }: { rating: number | null; onRate: (rating: number) => void }) {
 const [hover, setHover] = useState<number | null>(null);
 const shown = hover ?? rating;
 return (
  <>
   <RatingStars rating={rating} onRate={onRate} size={30} hideValue gap={6} onHoverChange={setHover} />
   <p className="rating-card-caption">
    {shown ? <span className="rating-card-word">{ratingWord(shown)}</span> : <span>Not rated yet</span>}
    {!hover && rating ? <span className="rating-card-hint"> · click the same star to clear</span> : null}
   </p>
  </>
 );
}

interface RatingCardProps {
 type: 'show' | 'movie';
 show?: ShowDetail | null;
 rating: number | null;
 onRate: (rating: number) => void;
 className?: string;
}

export function RatingCard({ type, show, rating, onRate, className = '' }: RatingCardProps) {
 return (
  <div className={`panel rating-card ${className}`}>
   <span className="t-eyebrow rating-card-eyebrow">Your rating</span>
   {type === 'show' && show ? <ShowRating show={show} /> : <MovieRating rating={rating} onRate={onRate} />}
  </div>
 );
}
