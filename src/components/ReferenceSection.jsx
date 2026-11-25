import {createElement, memo} from 'react';
import parse, {attributesToProps} from 'html-react-parser';
import './WobbleLabel.css';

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

/** Editable section templates are in src/content; no WordPress runtime is required. */
export default memo(function ReferenceSection({html, id}) {
  return <div id={id} className="reference-section">{parse(html, {replace: renderWobble})}</div>;
});
