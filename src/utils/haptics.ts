/**
 * Safely triggers device haptic vibration only when supported and after a user gesture,
 * preventing browser intervention console errors (e.g. when modals hydrate on page reload).
 */
export function safeVibrate(pattern: VibratePattern): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  const userActivation = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } })
    .userActivation;
  if (userActivation && !userActivation.hasBeenActive) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore restricted/unsupported vibration calls
  }
}
