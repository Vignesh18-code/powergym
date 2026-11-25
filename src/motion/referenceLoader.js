/**
 * Reference style-event loader: window.load -> fadeOut('slow'). jQuery's slow
 * duration is 600ms and its default swing easing is (1 - cos(PI * progress))/2.
 * The timeout is an upper bound for failed load events, never an added delay.
 */
export function finishReferenceLoader(element, {
  document: doc = document,
  window: win = window,
  maxLoadWait = 8000,
} = {}) {
  if (!element) return () => {};
  const preference = win.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = null;
  let fallback = null;
  let started = false;
  let stopped = false;

  function clearWaiting() {
    win.removeEventListener('load', begin);
    if (fallback !== null) win.clearTimeout(fallback);
    fallback = null;
  }

  function finish() {
    stopped = true;
    clearWaiting();
    if (frame !== null) win.cancelAnimationFrame(frame);
    frame = null;
    preference.removeEventListener('change', preferenceChanged);
    element.style.display = 'none';
    // fadeOut restores the initial opacity style once the element is hidden.
    element.style.opacity = '';
    element.setAttribute('aria-hidden', 'true');
  }

  function begin() {
    if (started || stopped) return;
    started = true;
    clearWaiting();
    element.classList.add('is-loaded');
    if (preference.matches) { finish(); return; }
    const start = win.performance.now();
    element.style.opacity = '1';
    const tick = time => {
      frame = null;
      if (stopped) return;
      const progress = Math.min(1, Math.max(0, (time - start) / 600));
      const eased = 0.5 - Math.cos(progress * Math.PI) / 2;
      element.style.opacity = String(1 - eased);
      if (progress === 1) finish();
      else frame = win.requestAnimationFrame(tick);
    };
    frame = win.requestAnimationFrame(tick);
  }

  function preferenceChanged() {
    if (started && preference.matches) finish();
  }

  preference.addEventListener('change', preferenceChanged);
  if (doc.readyState === 'complete') begin();
  else {
    win.addEventListener('load', begin, {once: true});
    fallback = win.setTimeout(begin, maxLoadWait);
  }
  return finish;
}
