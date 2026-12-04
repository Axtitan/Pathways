import { createContext, useContext } from 'react';

/**
 * True for screens hosted by the iOS native tab bar. On iOS 26+ that bar is
 * Liquid Glass and floats over the content, so screens must pad their bottom
 * edge (and lift pinned footers) instead of relying on the bar taking space.
 */
export const FloatingTabBarContext = createContext(false);

export const useFloatingTabBar = () => useContext(FloatingTabBarContext);

/**
 * Lower bound for the floating bar's footprint (bar + home indicator), in case
 * the measured safe area doesn't include the bar on some iOS version.
 */
export const MIN_FLOATING_TAB_BAR = 80;
