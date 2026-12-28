import { useEffect, useState } from 'react';
import { FOLDABLE_LAYOUT, SIDE_TABS_QUERY } from '../lib/layout-constants';

const DUAL_PANE_QUERIES = [FOLDABLE_LAYOUT.dualPaneQuery, FOLDABLE_LAYOUT.twoSegmentQuery];
const SIDE_TABS_QUERIES = [SIDE_TABS_QUERY];

function matchesAny(queries: string[]): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return queries.some((query) => window.matchMedia(query).matches);
}

/** Pass a constant list: a new array on each render would subscribe again every time. */
function useMatchesAny(queries: string[]): boolean {
  const [matched, setMatched] = useState(() => matchesAny(queries));

  useEffect(() => {
    if (!window.matchMedia) return;
    const lists = queries.map((query) => window.matchMedia(query));
    const update = () => setMatched(matchesAny(queries));
    lists.forEach((mq) => mq.addEventListener?.('change', update));
    update();
    return () => lists.forEach((mq) => mq.removeEventListener?.('change', update));
  }, [queries]);

  return matched;
}

/** True when the mobile layout has room for two panes (unfolded foldable, spanned dual-screen, tablet portrait). */
export function useDualPaneLayout(): boolean {
  return useMatchesAny(DUAL_PANE_QUERIES);
}

/** True when the device is held sideways and the tabs are a rail on the side (iPhone Duo open or closed, phones on their side). */
export function useSideTabsLayout(): boolean {
  return useMatchesAny(SIDE_TABS_QUERIES);
}
