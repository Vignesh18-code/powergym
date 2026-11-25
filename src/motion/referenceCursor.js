// Behavior and markup from the reference theme's assets/js/libs/cursor.js.
// All visual transitions remain in the locally bundled reference stylesheet.
const triggerSelector = '.pxl-cursor--cta,.pxl-close,button,a,input,[data-cursor],[data-cursor-label],[data-cursor-drap],[data-drap-style],[data-cursor-icon],[data-cursor-icon-right],textarea';
const activeClasses = ['is-active', 'has-label', 'has-drap', 'has-icon', 'has-icon-right', 'has-remove'];

export function setupReferenceCursor({ document: doc = document, window: win = window } = {}) {
  const cursor = doc.createElement('div');
  cursor.className = 'pxl-cursor pxl-js-cursor style-default';
  cursor.setAttribute('aria-hidden', 'true');
  const wrapper = doc.createElement('div');
  wrapper.className = 'pxl-cursor-wrapper';
  const parts = {};
  for (const name of ['follower', 'label', 'drap', 'icon']) {
    const part = doc.createElement('div');
    part.className = `pxl-cursor--${name} pxl-js-${name}`;
    wrapper.appendChild(part);
    parts[name] = part;
  }
  cursor.appendChild(wrapper);
  const section = doc.createElement('div');
  section.className = 'pxl-cursor-section';
  section.setAttribute('aria-hidden', 'true');
  doc.body.appendChild(cursor);
  doc.body.appendChild(section);

  // The original measures the hidden cursor once, before is-enabled is applied.
  const halfWidth = cursor.offsetWidth / 2;
  const halfHeight = cursor.offsetHeight / 2;
  let clientX = -100;
  let clientY = -100;
  let frame = null;
  let enabled = false;
  let disposed = false;
  const triggers = new Map();
  const sections = new Map();
  const listeners = [];

  function on(target, type, callback) {
    target.addEventListener(type, callback);
    listeners.push(() => target.removeEventListener(type, callback));
  }

  function render() {
    frame = null;
    if (disposed || doc.hidden) return;
    const transform = `translate(${clientX - halfWidth}px, ${clientY - halfHeight}px)`;
    cursor.style.transform = transform;
    section.style.transform = transform;
    frame = win.requestAnimationFrame(render);
  }

  function enter({ target }) {
    cursor.classList.add('is-active');
    section.classList.add('is-active');
    for (const [attribute, className, part] of [
      ['data-cursor-label', 'has-label', 'label'],
      ['data-cursor-drap', 'has-drap', 'drap'],
      ['data-cursor-icon', 'has-icon'],
      ['data-cursor-icon-right', 'has-icon-right'],
    ]) {
      const value = target.getAttribute(attribute);
      if (!value) continue;
      doc.body.classList.add('is-cursor-active');
      cursor.classList.add(className);
      if (part) parts[part].textContent = value;
    }
    const dragStyle = target.getAttribute('data-drap-style');
    if (dragStyle) {
      cursor.classList.add(dragStyle);
      parts.drap.textContent = dragStyle;
    }
    if (target.getAttribute('data-has-remove')) cursor.classList.add('has-remove');
  }

  function leave() {
    doc.body.classList.remove('is-cursor-active');
    cursor.classList.remove(...activeClasses);
    section.classList.remove('is-active');
    parts.label.textContent = '';
    parts.drap.textContent = '';
    parts.icon.textContent = '';
  }

  function bindNewTargets() {
    if (!enabled || disposed) return;
    doc.querySelectorAll(triggerSelector).forEach(element => {
      if (triggers.has(element)) return;
      element.addEventListener('mouseenter', enter);
      element.addEventListener('mouseleave', leave);
      triggers.set(element, () => {
        element.removeEventListener('mouseenter', enter);
        element.removeEventListener('mouseleave', leave);
      });
    });
    doc.querySelectorAll('.pxl-mouse-animation-yes').forEach(element => {
      if (sections.has(element)) return;
      const enterSection = () => cursor.classList.add('is-active-section');
      const leaveSection = () => cursor.classList.remove('is-active-section');
      element.addEventListener('mouseenter', enterSection);
      element.addEventListener('mouseleave', leaveSection);
      sections.set(element, () => {
        element.removeEventListener('mouseenter', enterSection);
        element.removeEventListener('mouseleave', leaveSection);
      });
    });
    // React-mounted menus can add/remove interactive targets after initial load.
    for (const map of [triggers, sections]) {
      for (const [element, remove] of map) {
        if (!element.isConnected) { remove(); map.delete(element); }
      }
    }
  }

  function breakpoint() {
    enabled = win.innerWidth >= 992;
    cursor.classList.toggle('is-enabled', enabled);
    if (enabled) bindNewTargets();
    else {
      triggers.forEach(remove => remove());
      sections.forEach(remove => remove());
      triggers.clear();
      sections.clear();
    }
  }

  cursor.classList.add('is-enabled');
  section.classList.add('is-enabled');
  on(doc, 'mousedown', () => cursor.classList.add('is-mouse-down'));
  on(doc, 'mouseup', () => cursor.classList.remove('is-mouse-down'));
  on(doc, 'mousemove', event => { clientX = event.clientX; clientY = event.clientY; });
  on(win, 'resize', breakpoint);
  on(doc, 'visibilitychange', () => {
    if (doc.hidden && frame !== null) { win.cancelAnimationFrame(frame); frame = null; }
    else if (!doc.hidden && frame === null) frame = win.requestAnimationFrame(render);
  });
  const observer = new win.MutationObserver(bindNewTargets);
  observer.observe(doc.body, { childList: true, subtree: true });
  breakpoint();
  frame = win.requestAnimationFrame(render);

  return () => {
    disposed = true;
    if (frame !== null) win.cancelAnimationFrame(frame);
    observer.disconnect();
    listeners.forEach(remove => remove());
    triggers.forEach(remove => remove());
    sections.forEach(remove => remove());
    doc.body.classList.remove('is-cursor-active');
    cursor.remove();
    section.remove();
  };
}
