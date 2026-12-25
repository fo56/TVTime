/**
 * The preview row of one list on the Lists page: up to 10 posters and a
 * "View all" card when there are more. Entries never matched to a library
 * title (from an import) show a + that opens the match picker.
 * Purely presentational: the page decides what clicks do.
 */
import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ListDetail, ListItem, itemMedia, itemTitleRefs } from '@/hooks/useLists';
import { TitleRef } from '@/types/media';
import { MediaCard } from '@/components/media/MediaCard';

const PREVIEW_COUNT = 10;

interface ListRowProps {
 list: ListDetail;
 /** `sequence`: the row's titles, for the details view's back / forward arrows. */
 onItemClick: (id: number, type: 'show' | 'movie', sequence: TitleRef[]) => void;
 onViewAll: (list: ListDetail) => void;
 /** An unmatched entry was clicked: pick its TMDB match. */
 onMatch: (item: ListItem, list: ListDetail) => void;
}

/** Card props for one list entry, shared by the row and the list modal. */
export function listItemCardProps(item: ListItem) {
 const media = itemMedia(item);
 return {
  title: media ? media.title : item.external_title,
  poster_path: media?.poster_path ?? null,
  genres: media?.genres ?? [],
  year: media?.year,
  is_favorite: media?.is_favorite ?? false,
  status: item.item_type === 'show' && item.show ? item.show.status : undefined,
  is_watched: item.item_type === 'movie' && item.movie ? item.movie.is_watched : undefined,
  type: item.item_type,
  has_review: media?.has_review ?? false,
 };
}

export function ListRow({ list, onItemClick, onViewAll, onMatch }: ListRowProps) {
 if (!list.items || list.items.length === 0) {
  return (
   <p className="list-empty-hint">
    Nothing here yet. Open any title and use <strong>Add to list</strong> to put it here.
   </p>
  );
 }

 const hasMore = list.total_items > PREVIEW_COUNT;

 return (
  <div className="list-row hide-scrollbar">
   {list.items.slice(0, PREVIEW_COUNT).map(item => {
    const media = itemMedia(item);
    const unmatched = !media || media.is_removed;
    return (
     <div key={item.id} className="list-row-item">
      <MediaCard
       {...listItemCardProps(item)}
       onClick={() => (media && !media.is_removed ? onItemClick(media.id, item.item_type, itemTitleRefs(list.items.slice(0, PREVIEW_COUNT))) : onMatch(item, list))}
       onAddClick={unmatched ? () => onMatch(item, list) : undefined}
       addLabel={`Find ${listItemCardProps(item).title} on TMDB and add it to your library`}
      />
     </div>
    );
   })}
   {hasMore && (
    <button type="button" className="list-row-more" onClick={() => onViewAll(list)}>
     <ArrowRight size={18} aria-hidden="true" />
     <span className="t-body-sm list-row-more-label">View all</span>
     <span className="t-caption">+{list.total_items - PREVIEW_COUNT} more</span>
    </button>
   )}
  </div>
 );
}
