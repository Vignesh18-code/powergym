import {useEffect, useId, useRef, useState} from 'react';
import {attributesToProps, domToReact} from 'html-react-parser';

/** Original nice-select markup and CSS, with React-owned keyboard interaction. */
export default function BmiSelect({node, options}) {
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(0);
  const root = useRef(null);
  const id = useId();
  const choices = node.children.filter(child => child.name === 'option').map(option => ({
    value: option.attribs.value,
    text: option.children.filter(child => child.type === 'text').map(child => child.data).join(''),
    disabled: 'disabled' in option.attribs,
  }));
  const selectedIndex = Math.max(0, choices.findIndex(choice => choice.value === value));
  function choose(index) {
    if (choices[index]?.disabled) return;
    setValue(choices[index].value);
    setFocused(index);
    setOpen(false);
  }
  useEffect(() => {
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  function onKeyDown(event) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Escape', 'Home', 'End'].includes(event.key)) event.preventDefault();
    if (event.key === 'Escape') { setOpen(false); return; }
    if (event.key === 'Enter' || event.key === ' ') {
      if (open) choose(focused); else { setFocused(selectedIndex); setOpen(true); }
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      let next = open ? focused + step : selectedIndex;
      while (choices[next]?.disabled) next += step;
      setFocused(Math.max(0, Math.min(choices.length - 1, next)));
      setOpen(true);
    } else if (event.key === 'Home') setFocused(0);
    else if (event.key === 'End') setFocused(choices.length - 1);
  }
  return <div ref={root} className={`nice-select bmi-select${open ? ' open' : ''}`} role="combobox"
    tabIndex={0} aria-label={node.attribs['aria-label']} aria-haspopup="listbox" aria-expanded={open}
    aria-controls={`${id}-list`} aria-activedescendant={open ? `${id}-${focused}` : undefined}
    aria-required={'required' in node.attribs} onKeyDown={onKeyDown}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onClick={() => { setFocused(selectedIndex); setOpen(!open); }}>
    <span className="current">{choices[selectedIndex]?.text}</span>
    <select {...attributesToProps(node.attribs)} tabIndex={-1} aria-hidden="true" value={value}
      onChange={event => setValue(event.target.value)}
      onInvalid={event => { event.preventDefault(); root.current?.focus(); setOpen(true); }}>
      {domToReact(node.children, options)}
    </select>
    <ul className="list" id={`${id}-list`} role="listbox" aria-label={node.attribs['aria-label']}>
      {choices.map((choice, index) => <li key={index} id={`${id}-${index}`} role="option"
        aria-selected={index === selectedIndex} aria-disabled={choice.disabled || undefined}
        className={`option${index === selectedIndex ? ' selected' : ''}${index === focused ? ' focus' : ''}${choice.disabled ? ' disabled' : ''}`}
        onPointerDown={event => event.preventDefault()}
        onMouseEnter={() => setFocused(index)}
        onClick={event => { event.stopPropagation(); choose(index); }}>{choice.text}</li>)}
    </ul>
  </div>;
}
