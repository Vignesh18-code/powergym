import {useState} from 'react';
import parse, {domToReact,attributesToProps} from 'html-react-parser';
import html from '../content/BmiCalculator.html?raw';
import {renderWobble} from './ReferenceSection';
import './BmiSelect.css';

function BmiSelect({node, options}) {
 const [value, setValue] = useState('');
 const choices = node.children.filter(child => child.name === 'option');
 const selected = choices.find(option => option.attribs.value === value) || choices[0];
 const label = selected?.children.filter(child => child.type === 'text').map(child => child.data).join('') || '';
 return <div className="nice-select bmi-select">
  <span className="current" aria-hidden="true">{label}</span>
  <select {...attributesToProps(node.attribs)} value={value} onChange={event => setValue(event.target.value)}>
   {domToReact(node.children, options)}
  </select>
 </div>;
}
export default function BmiCalculator(){
 const [result,setResult]=useState(null);
 function calculate(e){
  e.preventDefault();const f=e.currentTarget;
  const v=name=>Number(f.querySelector('.'+name).value);
  const height=v('height'),weight=v('weight'),age=v('age');
  if(!height||!weight||!age)return;
  const bmi=weight/(height/100)**2;
  const bmr=10*weight+6.25*height-5*age+(f.querySelector('.gender').value==='m'?5:-161);
  const tdee=bmr*v('activity');
  const total=tdee+(f.querySelector('.goal').value==='gain'?500:-500);
  setResult({bmi:bmi.toFixed(1),bmr:Math.round(bmr),tdee:Math.round(tdee),total:Math.round(total),protein:Math.round(total*.3/4),fat:Math.round(total*.25/9),carbs:Math.round(total*.45/4)});
 }
 const options={replace(node){
  const wobble = renderWobble(node);
  if (wobble) return wobble;
  if (node.name === 'select') return <BmiSelect node={node} options={options}/>;
  if(node.name==='form')return <form {...attributesToProps(node.attribs)} onSubmit={calculate}>{domToReact(node.children,options)}</form>;
  if(node.attribs?.class?.includes('result-wrap'))return <div {...attributesToProps(node.attribs)} style={{display:result?'block':'none'}} role="status" aria-live="polite">{result&&domToReact(node.children,options)}</div>;
  if(node.attribs?.class?.includes('r-item')){const key=node.attribs.class.split(' ').find(c=>c!=='r-item')?.replace('r-','');return <span className={node.attribs.class}>{result?.[key]}</span>;}
  if(node.name==='input'){const props=attributesToProps(node.attribs);return <input {...props} max={node.attribs.class==='height'?300:node.attribs.class==='age'?120:650}/>;}
 }};
 return <div id="bmi" className="reference-section">{parse(html,options)}</div>;
}
