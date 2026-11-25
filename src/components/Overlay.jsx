import {useEffect,useRef} from 'react';
const links=[['HOME','home'],['CLASSES','timetable'],['SERVICES','services'],['ABOUT US','about'],['TRAINERS','trainers'],['EVENTS','events'],['BLOG','news'],['CONTACT','contact']];
export default function Overlay({type,onClose}){
 const dialog=useRef(null);
 useEffect(()=>{const previous=document.activeElement;dialog.current.showModal();const el=dialog.current;const close=()=>onClose();el.addEventListener('cancel',close);return()=>{el.removeEventListener('cancel',close);previous?.focus();};},[onClose]);
 return <dialog ref={dialog} className={'site-dialog '+type} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
 <button className="dialog-close" aria-label="Close dialog" onClick={onClose}>×</button>
 {type==='video'?<iframe title="Hadkaur training video" src="https://www.youtube-nocookie.com/embed/SF4aHwxHtZ0?autoplay=1" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>:<div className="menu-panel"><img src="/assets/04876013-Logo.png" alt="Hadkaur"/><p>Welcome to Hadkaur Fitness! We are here to support and guide you.</p><nav aria-label="Expanded navigation">{links.map(([text,id])=><a key={id} href={'#'+id} onClick={onClose}>{text}</a>)}</nav><a className="btn btn-primary" href="tel:12345677345">+123 45677345</a></div>}
 </dialog>;
}
