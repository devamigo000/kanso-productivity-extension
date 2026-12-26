import { useEffect, useState } from 'react';
import { inPopup } from './files';

/** The popup's size: 780 by 600, or what is left of that when the browser makes the popup smaller to fit the screen. */
export function usePopupSize() {
  const [size, setSize] = useState({ width: 780, height: 600 });
  useEffect(() => {
    if (!inPopup()) return;
    // The browser sizes the popup to its content first, so measure once that is done.
    const timer = setTimeout(() => setSize({ width: Math.min(780, innerWidth), height: Math.min(600, innerHeight) }), 300);
    return () => clearTimeout(timer);
  }, []);
  return size;
}
