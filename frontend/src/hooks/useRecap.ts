/**
 * Data hook for the /recap page: the list of years with watch history, the
 * selected year's recap, and (optionally) one selected month's recap.
 * Sends the browser's time zone so the API buckets watches into the user's own
 * days and months. Refetches on the global `library-updated` event.
 * Does not render anything or compute stats — the API does the math.
 */
'use client';

import { useCallback, useEffect, useState } from 'react';
import { MonthRecap, RecapYear, YearRecap } from '@/types/recap';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

function browserTimeZone(): string {
 return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
 const res = await fetch(`${API_URL}${path}`, { signal });
 if (!res.ok) throw new Error(`Request failed: ${res.status}`);
 return res.json();
}

export function useRecap() {
 const [years, setYears] = useState<RecapYear[]>([]);
 const [selectedYear, setSelectedYear] = useState<number | null>(null);
 const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
 const [yearRecap, setYearRecap] = useState<YearRecap | null>(null);
 const [monthRecap, setMonthRecap] = useState<MonthRecap | null>(null);
 const [yearsLoaded, setYearsLoaded] = useState(false);
 const [error, setError] = useState<string | null>(null);
 // Bumped by library-updated so every effect below refetches
 const [version, setVersion] = useState(0);

 useEffect(() => {
  const bump = () => setVersion(v => v + 1);
  window.addEventListener('library-updated', bump);
  return () => window.removeEventListener('library-updated', bump);
 }, []);

 // Years with any history; default to the newest one
 useEffect(() => {
  const controller = new AbortController();
  getJson<RecapYear[]>(`/recap/years?tz=${encodeURIComponent(browserTimeZone())}`, controller.signal)
   .then(data => {
    setYears(data);
    setSelectedYear(current => current ?? (data[0]?.year ?? null));
    setYearsLoaded(true);
   })
   .catch(err => {
    if (err.name === 'AbortError') return;
    setError(err.message);
    setYearsLoaded(true);
   });
  return () => controller.abort();
 }, [version]);

 // The selected year's recap
 // NOTE: the previous recap stays on screen while a refetch runs (no flash);
 // `loading` below is derived from whether the data on screen is for this year.
 useEffect(() => {
  if (selectedYear === null) return;
  const controller = new AbortController();
  getJson<YearRecap>(`/recap/${selectedYear}?tz=${encodeURIComponent(browserTimeZone())}`, controller.signal)
   .then(data => { setYearRecap(data); setError(null); })
   .catch(err => { if (err.name !== 'AbortError') setError(err.message); });
  return () => controller.abort();
 }, [selectedYear, version]);

 // The selected month's recap (only when a month is picked)
 useEffect(() => {
  if (selectedYear === null || selectedMonth === null) return;
  const controller = new AbortController();
  getJson<MonthRecap>(`/recap/${selectedYear}/${selectedMonth}?tz=${encodeURIComponent(browserTimeZone())}`, controller.signal)
   .then(setMonthRecap)
   .catch(err => { if (err.name !== 'AbortError') setError(err.message); });
  return () => controller.abort();
 }, [selectedYear, selectedMonth, version]);

 // Switching year clears the month, since month numbers belong to a year
 const chooseYear = useCallback((year: number) => {
  setSelectedYear(year);
  setSelectedMonth(null);
 }, []);

 // Only hand out data that matches the current selection, so a stale year/month
 // never shows under a newly picked one while its request is in flight.
 const currentYearRecap = yearRecap && yearRecap.year === selectedYear ? yearRecap : null;
 const currentMonthRecap = monthRecap && selectedMonth !== null && monthRecap.year === selectedYear && monthRecap.month === selectedMonth
  ? monthRecap : null;
 const loading = !yearsLoaded || (selectedYear !== null && currentYearRecap === null && !error);

 return {
  years, selectedYear, chooseYear, selectedMonth, setSelectedMonth,
  yearRecap: currentYearRecap, monthRecap: currentMonthRecap, loading, error,
 };
}
