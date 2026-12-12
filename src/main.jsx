import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {styles} from './reference-styles';
import bodyClass from './content/body-class.txt?raw';
import App from './App';
import {finishReferenceLoader} from './motion/referenceLoader';
import './vendor/swiper-5.3.6.css';
import overrides from './styles.css?url';

const STYLE_TIMEOUT_MS = 8000;
const FONT_TIMEOUT_MS = 2000;

function loadStylesheet(href) {
  return new Promise(resolve => {
    const link = document.createElement('link');
    let settled = false;
    const finish = status => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      link.onload = null;
      link.onerror = null;
      if (status !== 'loaded') console.warn(`Stylesheet ${status}: ${href}`);
      resolve();
    };
    const timer = setTimeout(() => finish('timed out'), STYLE_TIMEOUT_MS);
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => finish('loaded');
    link.onerror = () => finish('failed');
    document.head.appendChild(link);
  });
}

async function prepareDisplayFonts() {
  if (!document.fonts) return;
  let timeout;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('400 90px "plateia bold"'),
        document.fonts.load('400 16px Montserrat'),
        document.fonts.load('500 13px Montserrat'),
      ]),
      new Promise(resolve => { timeout = setTimeout(resolve, FONT_TIMEOUT_MS); }),
    ]);
  } catch (error) {
    // A font failure must never leave the entire application blank.
    console.warn('Display fonts are unavailable; using fallback fonts.', error);
  } finally {
    clearTimeout(timeout);
  }
}

// Start the hero banner poster request before parsing and mounting the full page.
const heroPreload = document.createElement('link');
heroPreload.rel = 'preload';
heroPreload.as = 'image';
heroPreload.href = '/assets/powergym/banner-poster.jpg';
heroPreload.fetchPriority = 'high';
document.head.appendChild(heroPreload);

// Append synchronously in source order: CSS request completion must not change the cascade.
await Promise.all([...styles, overrides].map(loadStylesheet));
await prepareDisplayFonts();
document.body.classList.add(...bodyClass.trim().split(/\s+/));
const root = createRoot(document.getElementById('root'));
// Commit the page beneath the independently owned loader before starting its fade.
const BillingApp = /^\/(staff|join)\//.test(location.pathname) ? (await import('./billing/BillingApp')).default : null;
flushSync(() => root.render(BillingApp ? <BillingApp/> : <App/>));
const disposeLoader = finishReferenceLoader(document.getElementById('pxl-loadding'), {
  maxLoadWait: STYLE_TIMEOUT_MS,
});
if (import.meta.hot) import.meta.hot.dispose(disposeLoader);
