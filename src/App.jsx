import {useCallback,useState} from 'react';
import ReferenceSection from './components/ReferenceSection';
import BmiCalculator from './components/BmiCalculator';
import Overlay from './components/Overlay';
import ReferenceToolbar from './components/ReferenceToolbar';
import ContactForm from './components/ContactForm';
import useMotion from './useMotion';
import Header from './content/Header.html?raw';
import Hero from './content/Hero.html?raw';
import Services from './content/Services.html?raw';
import About from './content/About.html?raw';
import ExerciseMarquee from './content/ExerciseMarquee.html?raw';
import Features from './content/Features.html?raw';
import Trainers from './content/Trainers.html?raw';
import Timetable from './content/Timetable.html?raw';
import Offer from './content/Offer.html?raw';
import Membership from './content/Membership.html?raw';
import Events from './content/Events.html?raw';
import News from './content/News.html?raw';
import Footer from './content/Footer.html?raw';
import Instagram from './content/Instagram.html?raw';
export default function App(){
 const [overlay,setOverlay]=useState(null),close=useCallback(()=>setOverlay(null),[]);
 useMotion(setOverlay);
 return <><a className="skip-link" href="#main-content">Skip to content</a><div id="pxl-wapper"><ReferenceSection html={Header}/><main id="main-content" className="elementor elementor-131">
 <ReferenceSection html={Hero} id="home"/><ReferenceSection html={Services} id="services"/><ReferenceSection html={About} id="about"/><ReferenceSection html={ExerciseMarquee}/><ReferenceSection html={Features} id="features"/><BmiCalculator/><ReferenceSection html={Trainers} id="trainers"/><ReferenceSection html={Timetable} id="timetable"/><div className="elementor elementor-3516"><ReferenceSection html={Offer} id="offer"/><ReferenceSection html={Membership} id="membership"/></div><ReferenceSection html={Events} id="events"/><ReferenceSection html={News} id="news"/>
 <div className="elementor elementor-3093"><ContactForm/><ReferenceSection html={Instagram} id="instagram"/></div>
 </main><ReferenceSection html={Footer} id="footer"/><a href="#home" className="pxl-scroll-top" aria-label="Back to top"><i className="caseicon-long-arrow-right-three" aria-hidden="true"/></a></div><ReferenceToolbar/>{overlay&&<Overlay type={overlay} onClose={close}/>}</>;
}
