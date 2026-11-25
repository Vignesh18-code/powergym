import {memo} from 'react';
import parse from 'html-react-parser';
/** Editable section templates are in src/content; no WordPress runtime is required. */
export default memo(function ReferenceSection({html,id}) {return <div id={id} className="reference-section">{parse(html)}</div>;});
