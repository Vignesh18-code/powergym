/** Exact timing arithmetic used by the published Hadkaur scripts.
 * The source snapshots and differential tests live in scripts/fixtures and
 * scripts/reference-timing.test.mjs. Progress is normalized by the caller.
 */

// jQuery 3.7.1's default easing, used by numerator and the 800ms scroll-to-top.
export function swing(progress) {
  return 0.5 - Math.cos(progress * Math.PI) / 2;
}

// Numerator formats each jQuery tween step with parseInt(value, 10). Rounding
// would change the visible digits; truncation also differs for negative values.
export function counterValue(start, end, progress) {
  return parseInt((end - start) * swing(progress) + start, 10);
}

/**
 * Source parallax target without an easing override. Translation starts at 0;
 * pass scalarStart=1 for scale. The source truncates the endpoints, and only
 * non-scale final values, to signed integers. Scroll itself is not truncated.
 */
export function parallaxTarget(scroll, from, to, finalValue, scalarStart = 0) {
  const fromScroll = from | 0;
  const toScroll = to | 0;
  const final = scalarStart === 1 ? finalValue : finalValue | 0;
  const position = Math.min(Math.max(scroll, fromScroll), toScroll);
  return (final - scalarStart) * ((position - fromScroll) / (toScroll - fromScroll)) + scalarStart;
}

/**
 * Exactly one source animation frame. Use smoothness=1 for initialization,
 * otherwise the original default of 30. Never scale this recurrence by delta.
 * The final-value snap avoids a ceiling-rounded value stopping just above a
 * descending target; it intentionally applies only when target===finalValue.
 */
export function parallaxValue(previous, target, finalValue, smoothness = 30) {
  const divisor = (smoothness == null ? 30 : smoothness | 0) || 1;
  const next = Math.ceil((previous + (target - previous) / divisor) * 1000) / 1000;
  // The source adds each property into an accumulator initialized to +0.
  return (next === previous && target === finalValue ? finalValue : next) + 0;
}

export const REFERENCE_TIMING = Object.freeze({
  backToTopDuration: 800,
  letterStagger: 50,
});

// CSS animation-timing-function applies to EACH keyframe interval. WAAPI's
// effect-level easing must stay linear so that these two ease curves reproduce
// the original `.pxl-wobble span.pxl-xspin` animation, rather than easing twice.
export const REFERENCE_XSPIN_KEYFRAMES = Object.freeze([
  Object.freeze({ offset: 0, transform: 'scaleX(1)', easing: 'ease' }),
  Object.freeze({ offset: 0.5, transform: 'scaleX(0)', easing: 'ease' }),
  Object.freeze({ offset: 1, transform: 'scaleX(1)' }),
]);
export const REFERENCE_XSPIN_OPTIONS = Object.freeze({ duration: 300, iterations: 1, easing: 'linear' });
