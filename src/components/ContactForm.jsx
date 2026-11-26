import {useState} from 'react';
import parse, {attributesToProps, domToReact} from 'html-react-parser';
import html from '../content/Contact.html?raw';
import {contactMailto, contactRecipient} from '../contact';
import './ContactForm.css';

const fields = {
  'your-name': {label: 'Your full name', autoComplete: 'name'},
  'your-emaill': {label: 'E-mail address', autoComplete: 'email'},
  'your-subject': {label: 'Subject'},
  'textarea-823': {label: 'Your message'},
};

function SubmitButton({node}) {
  const [hovered, setHovered] = useState(false);
  // The reference preserves its plus icon until the first letter-flip hover.
  const label = node.children.filter(child => child.type === 'text').map(child => child.data).join('').trim();
  return <button {...attributesToProps(node.attribs)} aria-label={label} onMouseOver={() => setHovered(true)} onFocus={() => setHovered(true)}>
    {!hovered && label}
    {[...label].map((letter, index) => <span className="letter" style={hovered ? undefined : {display: 'none'}} aria-hidden="true" key={index}>{letter === ' ' ? '\u00a0' : letter}</span>)}
    {!hovered && domToReact(node.children.filter(child => child.type !== 'text'))}
  </button>;
}

export default function ContactForm() {
  const [handoff, setHandoff] = useState(false);
  function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const href = contactMailto({name: values.get('your-name'), email: values.get('your-emaill'), subject: values.get('your-subject'), message: values.get('textarea-823')});
    window.location.href = href;
    setHandoff(true);
  }
  const options = {replace(node) {
    if (node.name === 'form') {
      const {action, method, noValidate, ...props} = attributesToProps(node.attribs);
      return <form {...props} onSubmit={submit}>{domToReact(node.children, options)}</form>;
    }
    if (node.name === 'button' && node.attribs?.type === 'submit') return <SubmitButton node={node}/>;
    if (node.name === 'input' || node.name === 'textarea') {
      if (node.attribs.type === 'hidden') return <></>;
      const {value, defaultValue, ...props} = attributesToProps(node.attribs);
      const field = fields[node.attribs.name];
      if (!field) return undefined;
      const common = {...props, required: true, 'aria-label': field.label, autoComplete: field.autoComplete};
      return node.name === 'textarea' ? <textarea {...common}/> : <input {...common} placeholder={field.label}/>;
    }
    if (node.attribs?.class?.split(/\s+/).includes('wpcf7-response-output')) {
      return <div {...attributesToProps(node.attribs)} className={`wpcf7-response-output${handoff ? ' contact-handoff' : ''}`} role="status" aria-live="polite" aria-hidden={!handoff}>
        {handoff && <>Complete your enquiry in your email app and send it to {contactRecipient}.</>}
      </div>;
    }
  }};
  return <div id="contact" className="reference-section">{parse(html, options)}</div>;
}
