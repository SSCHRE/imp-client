import { useEffect, useRef, useState, type CSSProperties } from 'react';

export function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export function useAdded(keys: string[]) {
  const initial = useRef(new Set(keys));
  return (key: string) => !initial.current.has(key);
}

export function delay(ms: number) {
  return { '--delay': `${ms}ms` } as CSSProperties;
}
