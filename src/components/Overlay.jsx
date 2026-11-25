import {useEffect, useRef} from 'react';

const links = [
  ['HOME', 'home'], ['CLASSES', 'timetable'], ['SERVICES', 'services'],
  ['ABOUT US', 'about'], ['TRAINERS', 'trainers'], ['EVENTS', 'events'],
  ['BLOG', 'news'], ['CONTACT', 'contact'],
];

export default function Overlay({type, onClose}) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const documentStyle = document.documentElement.style;
    const previousOverflow = documentStyle.overflow;
    const previousGutter = documentStyle.scrollbarGutter;

    // Preserve the page's width while preventing background scrolling.
    documentStyle.scrollbarGutter = 'stable';
    documentStyle.overflow = 'hidden';
    if (!element.open) element.showModal();
    window.dispatchEvent(new CustomEvent('hadkaur:overlaychange', {detail: {open: true}}));

    const cancel = event => {
      event.preventDefault();
      onClose();
    };
    element.addEventListener('cancel', cancel);

    return () => {
      element.removeEventListener('cancel', cancel);
      if (element.open) element.close();
      documentStyle.overflow = previousOverflow;
      documentStyle.scrollbarGutter = previousGutter;
      window.dispatchEvent(new CustomEvent('hadkaur:overlaychange', {detail: {open: false}}));
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({preventScroll: true});
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialog}
      className={`site-dialog ${type}`}
      aria-label={type === 'video' ? 'Hadkaur training video' : 'Site navigation'}
      data-lenis-prevent=""
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button type="button" className="dialog-close" aria-label="Close dialog" onClick={onClose} autoFocus>×</button>
      {type === 'video' ? (
        <iframe
          title="Hadkaur training video"
          src="https://www.youtube-nocookie.com/embed/SF4aHwxHtZ0?autoplay=1"
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <div className="menu-panel">
          <img src="/assets/04876013-Logo.png" alt="Hadkaur"/>
          <p>Welcome to Hadkaur Fitness! We are here to support and guide you.</p>
          <nav aria-label="Expanded navigation">
            {links.map(([text, id]) => <a key={id} href={`#${id}`} onClick={onClose}>{text}</a>)}
          </nav>
          <a className="btn btn-primary" href="tel:12345677345">+123 45677345</a>
        </div>
      )}
    </dialog>
  );
}
