import { createContext, useContext } from 'react';

/**
 * Which floating tab bar hosts the current screen, if any. Both float over the
 * content, so screens pad their bottom edge and lift pinned footers.
 * - `native`: the iOS system bar (Liquid Glass on iOS 26+).
 * - `custom`: our own glass capsule on Android and web (TabBar.tsx).
 */
export type FloatingBar = 'native' | 'custom' | null;

export const FloatingTabBarContext = createContext<FloatingBar>(null);

export const useFloatingTabBar = () => useContext(FloatingTabBarContext);

/**
 * Lower bound for the native bar's footprint (bar + home indicator), in case
 * the measured safe area doesn't include the bar on some iOS version.
 */
export const MIN_FLOATING_TAB_BAR = 80;

export const TAB_BAR_HEIGHT = 64;

/** Distance from the screen's bottom edge to the custom bar, clear of the system navigation. */
export const tabBarOffset = (bottomInset: number) => Math.max(bottomInset + 6, 14);

/** Space the custom bar takes up at the bottom of a screen. */
export const tabBarFootprint = (bottomInset: number) => tabBarOffset(bottomInset) + TAB_BAR_HEIGHT;
