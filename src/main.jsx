import React from 'react';
import {createRoot} from 'react-dom/client';
import {styles} from './reference-styles';
import bodyClass from './content/body-class.txt?raw';
import App from './App';
import 'swiper/css';
import 'swiper/css/pagination';
import overrides from './styles.css?url';
// Retain the reference stylesheet order, so responsive typography and layout match.
await Promise.all([...styles,overrides].map(href=>new Promise(resolve=>{const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.onload=resolve;link.onerror=resolve;document.head.appendChild(link);}))); 
document.body.className=bodyClass;
createRoot(document.getElementById('root')).render(<App/>);
