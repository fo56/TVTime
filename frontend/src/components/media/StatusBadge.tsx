/**
 * The small round marks on posters (and the legend that explains them).
 * Each badge has a bright accent fill for sighted users and a text name (title +
 * aria-label) so the colour is never the only signal.
 * Which badge a title gets is passed in; the status itself comes from the API.
 */
import React from 'react';
import { CheckCircle2, Circle, Heart, MinusCircle, PlayCircle } from 'lucide-react';
import { SHOW_STATUS_LABEL, MOVIE_STATE_LABEL, timesWatchedLabel } from '@/utils/labels';

export type BadgeKind = 'watching' | 'done' | 'stopped' | 'rewatched' | 'favorite';

const BADGE_SIZE = 22;

/** Picks the badge for a card, or null for "no badge" (not started / watchlist). */
export function badgeFor({ type, status, isWatched, watchedCount }: { type?: 'show' | 'movie'; status?: string | null; isWatched?: boolean; watchedCount?: number }): BadgeKind | null {
 if (watchedCount && watchedCount > 1) return 'rewatched';
 if ((type === 'movie' && isWatched) || (type === 'show' && status === 'up_to_date')) return 'done';
 if (status === 'stopped') return 'stopped';
 if (status === 'continuing') return 'watching';
 return null;
}

function labelFor(kind: BadgeKind, type: 'show' | 'movie' | undefined, watchedCount?: number): string {
 switch (kind) {
  case 'watching': return SHOW_STATUS_LABEL.continuing;
  case 'done': return type === 'movie' ? MOVIE_STATE_LABEL.watched : SHOW_STATUS_LABEL.up_to_date;
  case 'stopped': return SHOW_STATUS_LABEL.stopped;
  case 'rewatched': return timesWatchedLabel(watchedCount ?? 2);
  case 'favorite': return 'Favorite';
 }
}

export function StatusBadge({ kind, type, watchedCount }: { kind: BadgeKind; type?: 'show' | 'movie'; watchedCount?: number }) {
 const label = labelFor(kind, type, watchedCount);
 let icon: React.ReactNode;
 switch (kind) {
  case 'watching':
   icon = <PlayCircle size={BADGE_SIZE} color="var(--accent-blue-ink)" fill="var(--accent-blue)" strokeWidth={1.5} />;
   break;
  case 'done':
   icon = <CheckCircle2 size={BADGE_SIZE} color="var(--accent-green-ink)" fill="var(--accent-green)" strokeWidth={1.5} />;
   break;
  case 'stopped':
   icon = <MinusCircle size={BADGE_SIZE} color="var(--accent-red-ink)" fill="var(--accent-red)" strokeWidth={1.5} />;
   break;
  case 'favorite':
   icon = <Heart size={18} fill="var(--accent-pink)" color="var(--accent-pink-ink)" strokeWidth={1.5} />;
   break;
  case 'rewatched':
   icon = (
    <span className="status-badge-count">
     <Circle size={BADGE_SIZE} color="var(--accent-green-ink)" fill="var(--accent-green)" strokeWidth={1.5} />
     <span>×{watchedCount ?? 2}</span>
    </span>
   );
   break;
 }
 return <span className="status-badge" role="img" aria-label={label} title={label}>{icon}</span>;
}

/** One line under the filters that says what each badge means. */
export function BadgeLegend({ type }: { type: 'show' | 'movie' }) {
 const kinds: BadgeKind[] = type === 'show' ? ['watching', 'done', 'stopped', 'rewatched', 'favorite'] : ['done', 'rewatched', 'favorite'];
 return (
  <ul className="badge-legend" aria-label="What the poster badges mean">
   {kinds.map(k => (
    <li key={k}>
     <StatusBadge kind={k} type={type} watchedCount={2} />
     <span>{k === 'rewatched' ? 'Rewatched' : labelFor(k, type)}</span>
    </li>
   ))}
  </ul>
 );
}
