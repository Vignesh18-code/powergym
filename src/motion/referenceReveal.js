import WOW from '../vendor/wow.reference.js';

/** Original WOW timing and visibility tests, with complete React-safe teardown. */
export function createReferenceReveal(options = {}) {
  const instance = new WOW({
    boxClass: 'wow',
    animateClass: 'animated',
    offset: 0,
    mobile: true,
    live: true,
    scrollContainer: null,
    resetAnimation: true,
    ...options,
  });
  let disposed = false;
  const frames = new Set();
  // WOW schedules style writes through this function. Retain the same one-frame
  // timing while ensuring queued writes cannot survive an unmounted React tree.
  instance.animate = callback => {
    const frame = requestAnimationFrame(() => {
      frames.delete(frame);
      if (!disposed) callback();
    });
    frames.add(frame);
    return frame;
  };
  instance.init();
  instance.destroy = () => {
    disposed = true;
    instance.stop();
    instance._referenceObserver?.disconnect();
    document.removeEventListener('DOMContentLoaded', instance.start);
    frames.forEach(frame => cancelAnimationFrame(frame));
    frames.clear();
    (instance.all || []).forEach(element => {
      for (const event of ['animationend', 'oanimationend', 'webkitAnimationEnd', 'MSAnimationEnd']) {
        element.removeEventListener(event, instance.resetAnimation);
      }
      element.classList.remove(instance.config.animateClass);
      element.style.visibility = 'visible';
      element.style.animationName = '';
      element.style.mozAnimationName = '';
      element.style.webkitAnimationName = '';
    });
  };
  return instance;
}
