import {useCallback, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {domToReact, htmlToDOM} from 'html-react-parser';
import panelMarkup from '../content/HeaderPanels.html?raw';
import {swing} from '../motion/referenceTiming';
import './Header.css';

const panels = htmlToDOM(panelMarkup);
const panelContent = name => panels.find(node => node.attribs?.['data-header-panel'] === name)?.children || [];
const desktopContent = panelContent('desktop');
const mobileContent = panelContent('mobile');

export default function Overlay({type, onClose}) {
  const dialog = useRef(null);
  const closeTimer = useRef(null);
  // Section to reveal once the modal has closed and page scrolling is unlocked.
  const pendingTarget = useRef(null);
  const submenuAnimations = useRef(new Map());
  const [active, setActive] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const isVideo = type === 'video';
  const isMobile = type === 'menu-mobile' || (type === 'menu' && window.matchMedia('(max-width:1199px)').matches);

  const requestClose = useCallback(() => {
    if (closeTimer.current !== null) return;
    setActive(false);
    const duration = window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : isVideo ? 160 : 250;
    closeTimer.current = window.setTimeout(onClose, duration);
  }, [isVideo, onClose]);

  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const documentStyle = document.documentElement.style;
    const previousOverflow = documentStyle.overflow;
    const bodyWasLocked = document.body.classList.contains('body-overflow');
    document.body.classList.add('body-overflow');
    documentStyle.overflow = 'hidden';
    if (!element.open) element.showModal();
    window.dispatchEvent(new CustomEvent('hadkaur:overlaychange', {detail: {open: true}}));

    // Establish the source's off-screen position before its 250 ms entrance.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (closeTimer.current !== null) return;
        setActive(true);
      });
    });
    const cancel = event => { event.preventDefault(); requestClose(); };
    element.addEventListener('cancel', cancel);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(closeTimer.current);
      submenuAnimations.current.forEach(animation => animation.cancel());
      submenuAnimations.current.clear();
      element.removeEventListener('cancel', cancel);
      if (element.open) element.close();
      documentStyle.overflow = previousOverflow;
      if (!bodyWasLocked) document.body.classList.remove('body-overflow');
      window.dispatchEvent(new CustomEvent('hadkaur:overlaychange', {detail: {open: false}}));
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({preventScroll: true});
      // While the modal is open the page cannot scroll (and its sections are inert), so a
      // menu link or search result scrolls only now, after the lock has been released.
      const pending = pendingTarget.current;
      if (pending?.element.isConnected) {
        if (pending.hash && location.hash !== pending.hash) history.pushState(null, '', pending.hash);
        // window.scrollTo, not scrollIntoView: the page's running motion cancels a smooth
        // scrollIntoView after a few pixels. Keep the header clearance the page declares.
        const headerClearance = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        const top = pending.element.getBoundingClientRect().top + window.scrollY - headerClearance;
        window.scrollTo({top, behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'});
      }
    };
  }, [requestClose]);

  useEffect(() => {
    if (!active) return;
    // Focus after the active/inert attributes have reached the browser's next
    // rendering frame, rather than during the hidden panel's admission to the
    // native dialog top layer.
    const frame = requestAnimationFrame(() => {
      dialog.current?.querySelector('[data-close-panel]')?.focus({preventScroll: true});
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);

  function setSubmenu(toggle, expanded) {
    const submenu = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!submenu) return;
    const currentHeight = submenu.getBoundingClientRect().height;
    submenuAnimations.current.get(submenu)?.cancel();
    toggle.classList.toggle('active', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${toggle.parentElement.querySelector(':scope > a')?.textContent.trim() || 'menu'}`);
    submenu.classList.toggle('active', expanded);
    submenu.inert = !expanded;
    submenu.style.display = 'block';
    const fullHeight = submenu.scrollHeight;
    const previousHeight = submenu.style.height;
    const previousOverflow = submenu.style.overflow;
    const restoreStyles = () => {
      submenu.style.height = previousHeight;
      submenu.style.overflow = previousOverflow;
    };
    const finish = () => {
      restoreStyles();
      submenu.style.display = expanded ? 'block' : 'none';
      submenuAnimations.current.delete(submenu);
    };
    if (window.matchMedia('(prefers-reduced-motion:reduce)').matches) { finish(); return; }
    const targetHeight = expanded ? fullHeight : 0;
    const started = performance.now();
    let frame;
    const step = now => {
      const progress = Math.min(1, (now - started) / 400);
      submenu.style.height = `${currentHeight + (targetHeight - currentHeight) * swing(progress)}px`;
      if (progress === 1) finish();
      else frame = requestAnimationFrame(step);
    };
    submenu.style.height = `${currentHeight}px`;
    submenu.style.overflow = 'hidden';
    submenuAnimations.current.set(submenu, {cancel() {
      cancelAnimationFrame(frame);
      restoreStyles();
    }});
    frame = requestAnimationFrame(step);
  }

  function onPanelClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-close-panel],.pxl-item--overlay,.pxl-header-menu-backdrop') || target === event.currentTarget) {
      requestClose();
      return;
    }
    const toggle = target.closest('[data-menu-toggle]');
    const anchor = target.closest('a');
    const parentToggle = anchor?.getAttribute('href') === '#' ? anchor.parentElement.querySelector(':scope > [data-menu-toggle]') : null;
    if (toggle || parentToggle) {
      event.preventDefault();
      const control = toggle || parentToggle;
      const expanded = control.getAttribute('aria-expanded') !== 'true';
      // The source closes every expanded descendant of this menu level.
      control.closest('ul').querySelectorAll('[data-menu-toggle][aria-expanded="true"]').forEach(sibling => {
        if (sibling !== control) setSubmenu(sibling, false);
      });
      setSubmenu(control, expanded);
    } else if (anchor?.getAttribute('href') === '#') {
      event.preventDefault();
    } else if (anchor?.getAttribute('href')?.startsWith('#')) {
      const hash = anchor.getAttribute('href');
      const element = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (element) {
        event.preventDefault();
        pendingTarget.current = {element, hash};
      }
      requestClose();
    }
  }

  function onSearch(event) {
    event.preventDefault();
    const query = new FormData(event.target).get('s')?.toString().trim().toLowerCase();
    if (!query) return;
    const match = [...document.querySelectorAll('main .reference-section[id]')]
      .find(section => section.textContent.toLowerCase().includes(query));
    if (!match) {
      setSearchMessage('No matching section. Try membership, training or contact.');
      return;
    }
    setSearchMessage('');
    pendingTarget.current = {element: match, hash: `#${match.id}`};
    requestClose();
  }

  if (isVideo) {
    return <dialog ref={dialog} className={`header-dialog video-dialog mfp-wrap mfp-auto-cursor mfp-fade ${active ? 'mfp-ready' : 'mfp-removing'}`} aria-label="Training video" data-lenis-prevent="" onClick={onPanelClick}>
      <div className="mfp-container mfp-s-ready mfp-iframe-holder" onClick={event => { if (event.target === event.currentTarget) requestClose(); }}>
        <div className="mfp-content"><div className="mfp-iframe-scaler">
          <button type="button" className="mfp-close" aria-label="Close video" data-close-panel="">×</button>
          <iframe className="mfp-iframe" title="Training video" src="https://www.youtube-nocookie.com/embed/SF4aHwxHtZ0?autoplay=1" allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        </div></div>
      </div>
    </dialog>;
  }

  if (isMobile) {
    const content = <dialog ref={dialog} className={`header-dialog mobile-menu-dialog ${active ? 'active' : ''}`} aria-label="Site navigation" data-lenis-prevent="" onClick={onPanelClick} onSubmit={onSearch}>
      {domToReact(mobileContent, {replace: node => {
        if (node.attribs?.class === 'pxl-header-menu') return <div className={`pxl-header-menu ${active ? 'active' : ''}`} inert={!active}>{domToReact(node.children)}{searchMessage && <p role="status" className="menu-search-status">{searchMessage}</p>}</div>;
      }})}
      <div className="pxl-header-menu-backdrop" aria-hidden="true" />
    </dialog>;
    // Keep the original header ancestry so the source mobile styles apply unchanged.
    return createPortal(content, document.getElementById('pxl-header-mobile'));
  }

  return createPortal(<dialog ref={dialog} id="pxl-hidden-panel-popup" className={`header-dialog pxl-popup-wrap ${active ? 'active' : ''}`} aria-label="Power Gym contact panel" data-lenis-prevent="" onClick={onPanelClick}>
    {domToReact(desktopContent)}
  </dialog>, document.getElementById('pxl-wapper'));
}
