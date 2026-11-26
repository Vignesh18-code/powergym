import createReferenceJquery from '../vendor/jquery.reference';

let referenceJquery;

/** Source Home 3 navigation and jQuery effects, scoped to this section. */
export function setupReferenceMembership(section, isReduced = () => false) {
  if (!section) return () => {};
  const $ = referenceJquery ||= createReferenceJquery(window, true);
  const controls = [...section.querySelectorAll('.pxl-tab--title')];
  const visibleControls = [...section.querySelectorAll('.pxl-navigation-tab .pxl-tab--title')];
  const panels = $(section).find('.pxl-tabs--content .pxl-tab--content');
  const originals = [...panels].map(panel => panel.getAttribute('style'));
  const syncAria = () => controls.forEach(control => control.setAttribute('aria-selected', String(control.classList.contains('active'))));
  const activate = event => {
    event.preventDefault();
    // The original cloned navigation flips BOTH active classes on every click,
    // then invokes the newly active hidden tab; it does not select the hit side.
    controls.forEach(control => control.classList.toggle('active'));
    const active = visibleControls.find(control => control.classList.contains('active'));
    const target = section.querySelector(active.dataset.target);
    syncAria();
    const duration = isReduced() ? 0 : 300;
    // Keep the original fx queue, first tick, display restoration, and five
    // vertical tweens (height, padding, margins), including rapid click queues.
    panels.slideUp(duration);
    $(target).slideDown(duration);
  };
  const keydown = event => {
    if (event.key === 'Enter' || event.key === ' ') activate(event);
  };
  syncAria();
  visibleControls.forEach(control => {
    control.addEventListener('click', activate);
    control.addEventListener('keydown', keydown);
  });
  return () => {
    visibleControls.forEach(control => {
      control.removeEventListener('click', activate);
      control.removeEventListener('keydown', keydown);
    });
    panels.stop(true, true);
    [...panels].forEach((panel, index) => {
      if (originals[index] === null) panel.removeAttribute('style');
      else panel.setAttribute('style', originals[index]);
    });
  };
}
