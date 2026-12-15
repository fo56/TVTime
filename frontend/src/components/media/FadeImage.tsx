/**
 * <img> that fades in once it has loaded instead of popping in (CSS:
 * img.template-card-img / .is-loaded in components.css).
 * Also checks `complete` when the element attaches, because an image the
 * browser already had cached can finish before React attaches onLoad, and
 * would otherwise stay hidden.
 */
'use client';

import React, { useCallback, useState } from 'react';

type Props = React.ImgHTMLAttributes<HTMLImageElement> & { src?: string };

export function FadeImage({ className = '', onLoad, onError, src, alt, ...rest }: Props) {
 // The src that finished loading; a new src starts hidden again until it loads
 const [loadedSrc, setLoadedSrc] = useState<string | undefined>(undefined);
 const loaded = loadedSrc !== undefined && loadedSrc === src;

 const attach = useCallback((img: HTMLImageElement | null) => {
  if (img?.complete && img.naturalWidth > 0) setLoadedSrc(src);
 }, [src]);

 return (
  // eslint-disable-next-line @next/next/no-img-element -- TMDB posters are served straight from TMDB's CDN
  <img
   ref={attach}
   src={src}
   alt={alt ?? ''}
   className={`${className} ${loaded ? 'is-loaded' : ''}`}
   onLoad={e => { setLoadedSrc(src); onLoad?.(e); }}
   // Show whatever the browser shows for a broken image rather than an empty box
   onError={e => { setLoadedSrc(src); onError?.(e); }}
   {...rest}
  />
 );
}
