'use client';

import React, { useState } from 'react';
import { useLists, ListDetail } from '@/hooks/useLists';
import { ListRow } from '@/components/lists/ListRow';
import { ListModal } from '@/components/lists/ListModal';
import { MediaModal } from '@/components/media/MediaModal';

export default function ListsPage() {
 const { lists, loading, error } = useLists();
 
 const [selectedList, setSelectedList] = useState<ListDetail | null>(null);
 const [selectedMediaId, setSelectedMediaId] = useState<number | null>(null);
 const [selectedMediaType, setSelectedMediaType] = useState<'show' | 'movie' | null>(null);

 const handleItemClick = (id: number, type: 'show' | 'movie') => {
  setSelectedMediaId(id);
  setSelectedMediaType(type);
 };

 return (
  <main className="page-transition">
   <section className="container section-gap" style={{ marginTop: 'var(--spacing-lg)' }}>
    <div style={{ minHeight: '80vh' }}>
     <h1 className="t-display-xl" style={{ marginBottom: '16px' }}>Lists.</h1>
     <p className="t-subhead" style={{ color: 'var(--colors-text-muted)', marginBottom: '48px' }}>Your custom collections.</p>

   {loading ? (
    <div style={{ textAlign: 'center', padding: '100px 0', opacity: 0.5 }}>
     <div className="t-headline">Loading lists...</div>
    </div>
   ) : error ? (
    <div style={{ textAlign: 'center', padding: '100px 0', color: 'var(--colors-semantic-error)' }}>
     <div className="t-headline">Error loading lists</div>
     <p>{error}</p>
    </div>
   ) : lists.length === 0 ? (
    <div style={{ textAlign: 'center', padding: '100px 0', opacity: 0.5 }}>
     <div className="t-headline">No lists found</div>
     <p>Create some lists on TVTime or import your data.</p>
    </div>
   ) : (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
     {lists.map((list) => (
      <ListRow 
       key={list.id} 
       list={list} 
       onItemClick={handleItemClick}
       onViewAll={(l) => setSelectedList(l)}
      />
     ))}
    </div>
   )}

    </div>
   </section>

   {selectedList && (
    <ListModal 
     list={selectedList} 
     onClose={() => setSelectedList(null)} 
     onItemClick={handleItemClick}
     isTop={!selectedMediaId}
    />
   )}

   {selectedMediaId && selectedMediaType && (
    <MediaModal
     isOpen={true}
     id={selectedMediaId}
     type={selectedMediaType}
     onClose={() => {
      setSelectedMediaId(null);
      setSelectedMediaType(null);
     }}
    />
   )}
  </main>
 );
}
