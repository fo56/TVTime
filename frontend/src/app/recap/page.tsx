'use client';

/**
 * Recap page: how much was watched per year and per month.
 * Layout, top to bottom: year picker -> the year's headline numbers -> monthly
 * chart + its table view (pick a month there) -> highlights (top shows, movies,
 * genres) for the picked month, or the whole year when no month is picked.
 * Data comes from useRecap; this file only composes the pieces.
 */
import React from 'react';
import { useRecap } from '@/hooks/useRecap';
import RecapStatTiles from '@/components/recap/RecapStatTiles';
import MonthlyChart, { MONTH_LONG } from '@/components/recap/MonthlyChart';
import MonthTable from '@/components/recap/MonthTable';
import RecapHighlights from '@/components/recap/RecapHighlights';

export default function RecapPage() {
 const { years, selectedYear, chooseYear, selectedMonth, setSelectedMonth, yearRecap, monthRecap, loading, error } = useRecap();
 const monthName = selectedMonth !== null ? MONTH_LONG[selectedMonth - 1] : null;

 return (
  <main>
   <section className="container section-gap" style={{ marginTop: 'var(--spacing-lg)' }}>
    <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xxl)' }}>
     <h1 className="t-display-xl" style={{ margin: 0 }}>Recap.</h1>

     {error ? (
      <p className="t-body" style={{ color: 'var(--colors-semantic-error)' }}>couldn&apos;t load your recap: {error}</p>
     ) : !loading && years.length === 0 ? (
      <p className="t-body" style={{ color: 'var(--colors-text-muted)' }}>
       no watch history yet. mark episodes or movies as watched (or import your tvtime data) and your recap shows up here.
      </p>
     ) : (
      <>
       <div className="filter-bar" style={{ marginBottom: 0 }}>
        {years.map(y => (
         <button key={y.year} className={`pricing-tab ${selectedYear === y.year ? 'pricing-tab-selected' : ''}`} onClick={() => chooseYear(y.year)}>
          {y.year}
         </button>
        ))}
       </div>

       {loading || !yearRecap ? (
        <p className="t-body" style={{ color: 'var(--colors-text-muted)' }}>loading {selectedYear ?? ''}…</p>
       ) : (
        <>
         <RecapStatTiles totals={yearRecap.totals} />

         <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
          <h2 className="t-headline" style={{ margin: 0 }}>Month by month</h2>
          <p className="t-body-sm" style={{ color: 'var(--colors-text-muted)', margin: 0 }}>
           hours watched each month. pick a month to see its highlights.
          </p>
          <MonthlyChart months={yearRecap.months} selectedMonth={selectedMonth} onSelectMonth={setSelectedMonth} />
          <MonthTable months={yearRecap.months} selectedMonth={selectedMonth} onSelectMonth={setSelectedMonth} />
         </section>

         <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-xl)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', flexWrap: 'wrap' }}>
           <h2 className="t-headline" style={{ margin: 0, fontSize: 'var(--typography-card-title)' }}>
            {monthName ? `${monthName} ${selectedYear}` : `${selectedYear} highlights`}
           </h2>
           {monthName && (
            <button className="pricing-tab" onClick={() => setSelectedMonth(null)}>back to all of {selectedYear}</button>
           )}
          </div>

          {monthName ? (
           monthRecap ? (
            <>
             <RecapStatTiles totals={monthRecap.totals} />
             <RecapHighlights period={monthRecap} />
            </>
           ) : <p className="t-body-sm" style={{ color: 'var(--colors-text-muted)' }}>loading {monthName}…</p>
          ) : (
           <RecapHighlights period={yearRecap} />
          )}
         </section>
        </>
       )}
      </>
     )}
    </div>
   </section>
  </main>
 );
}
