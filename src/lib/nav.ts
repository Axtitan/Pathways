import { router, type Href } from 'expo-router';

/**
 * Close a modal / go back, but never dead-end: when the screen was opened
 * directly (deep link, web refresh) there is no history, so go to `fallback`.
 */
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
