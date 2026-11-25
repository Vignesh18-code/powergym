import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import parse from 'html-react-parser';
import toolbarMarkup from '../content/ReferenceToolbar.html?raw';
import './ReferenceToolbar.css';

const content = parse(toolbarMarkup);

export default function ReferenceToolbar() {
  const [host, setHost] = useState(() => document.body);

  useEffect(() => {
    // The source toolbar sits above all overlays. Native dialogs use the top
    // layer, so move this single toolbar into the current dialog while open.
    const updateHost = () => setHost(document.querySelector('dialog.header-dialog[open]') || document.body);
    window.addEventListener('hadkaur:overlaychange', updateHost);
    updateHost();
    return () => window.removeEventListener('hadkaur:overlaychange', updateHost);
  }, []);

  return createPortal(content, host);
}
