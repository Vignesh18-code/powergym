import {createElement, memo, useState} from 'react';
import parse, {attributesToProps, domToReact} from 'html-react-parser';
import './WobbleLabel.css';
import InstagramReels from './InstagramReels';

function textContent(node) {
  return node.type === 'text' ? node.data : (node.children || []).map(textContent).join('');
}

/** Keep character animation markup under React's ownership. */
export function renderWobble(node) {
  if (!node.attribs?.class?.split(/\s+/).includes('pxl-wobble')) return undefined;
  const label = textContent(node)
    .replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, '')
    .replace(/[\t\n\r ]+/g, ' ');
  return createElement(node.name, attributesToProps(node.attribs),
    <span className="wobble-accessible-label">{label.replace(/\u00a0/g, ' ').trim()}</span>,
    ...[...label].map((character, index) => (
      <span className="letter" aria-hidden="true" key={index}>{character === ' ' ? '\u00a0' : character}</span>
    )),
  );
}

function InitialWobble({node}) {
  const [hovered, setHovered] = useState(false);
  const label = textContent(node).trim().replace(/[\t\n\r ]+/g, ' ');
  return createElement(node.name, {
    ...attributesToProps(node.attribs), 'aria-label': label,
    onMouseOver: () => setHovered(true), onFocus: () => setHovered(true),
  }, !hovered && domToReact(node.children),
  ...[...label].map((character, index) => <span className="letter" aria-hidden="true" style={hovered ? undefined : {display:'none'}} key={index}>{character === ' ' ? '\u00a0' : character}</span>));
}

/** Editable section templates are in src/content; no WordPress runtime is required. */
export default memo(function ReferenceSection({html, id}) {
  const wobble = id === 'offer' || id === 'membership'
    ? node => node.attribs?.class?.split(/\s+/).includes('pxl-wobble') ? <InitialWobble node={node}/> : undefined
    : renderWobble;
  // Placeholder in the Instagram section for the live reels embed.
  const replace = node => node.attribs && 'data-instagram-reels' in node.attribs ? <InstagramReels/> : wobble(node);
  return <div id={id} className="reference-section">{parse(html, {replace})}</div>;
});
