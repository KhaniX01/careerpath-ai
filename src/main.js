import './styles/tokens.css';
import './styles/global.css';
import gsap from 'gsap';
import { initParticleScene } from './three/scene.js';
import { mountAnalyzeForm } from './ui/analyzeForm.js';

const disposeScene = initParticleScene(document.body);

document.querySelector('#app').innerHTML = `
  <main>
    <section class="hero section" aria-labelledby="hero-heading">
      <div class="container">
        <div class="hero__content">
          <span class="chip chip--accent hero__reveal">CareerPath AI</span>
          <h1 id="hero-heading" class="hero__title hero__reveal">
            Find your path. <span class="text-gradient">Close your skill gap.</span>
          </h1>
          <p class="hero__subtitle hero__reveal">
            Map your current skills against real career roles and get a focused roadmap forward.
          </p>
          <div class="hero__actions hero__reveal">
            <button id="start-analysis-btn" class="btn-primary" type="button">
              Start Analysis
            </button>
          </div>
        </div>
      </div>
    </section>

    <section id="analyze" class="section analyze-section" aria-label="Skill Gap Analysis"></section>
  </main>
`;

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!prefersReducedMotion) {
  gsap.from('.hero__reveal', {
    y: 24,
    opacity: 0,
    duration: 0.85,
    ease: 'power3.out',
    stagger: 0.12,
    clearProps: 'transform,opacity',
  });
}

const startBtn = document.querySelector('#start-analysis-btn');
const analyzeSection = document.querySelector('#analyze');

if (analyzeSection) {
  mountAnalyzeForm(analyzeSection);
}

if (startBtn && analyzeSection) {
  startBtn.addEventListener('click', () => {
    analyzeSection.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  });
}

window.addEventListener('beforeunload', disposeScene, { once: true });
