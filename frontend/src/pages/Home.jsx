import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import '../landing/landing.css';
import { Footer, Header } from '../landing/Chrome.jsx';
import Intro from '../landing/Intro.jsx';
import { About, Collections, Curated, Hero, Lookbook } from '../landing/Sections.jsx';

/** Landing page cinematográfica. Lleva su propio header y footer (no usa el Layout general). */
export default function Home() {
  const introRef = useRef(null);
  const { hash } = useLocation();

  // El scroll suave y el "imán" entre escenas solo existen mientras esta página está montada.
  useEffect(() => {
    document.documentElement.classList.add('vl-root');
    return () => document.documentElement.classList.remove('vl-root');
  }, []);

  // Llegar desde otra página con /#lookbook o /#contacto
  useEffect(() => {
    if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView(), 150);
  }, [hash]);

  return (
    <div className="vl">
      <Header introRef={introRef} />
      <Intro introRef={introRef} />
      <Hero />
      <Collections />
      <Curated />
      <Lookbook />
      <div className="vl-last">
        <About />
        <Footer />
      </div>
    </div>
  );
}
