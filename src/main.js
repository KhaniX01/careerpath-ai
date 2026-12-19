import './styles/tokens.css';
import './styles/global.css';
import gsap from 'gsap';
import { initParticleScene } from './three/scene.js';
import { mountAnalyzeForm } from './ui/analyzeForm.js';
import { mountResultsView } from './ui/resultsView.js';
import { mountRoadmapView } from './ui/roadmapView.js';
import { analyzeProfile, generateRoadmap } from './api.js';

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

    <section id="results" class="section results-section" aria-label="Career Analysis Results" hidden></section>

    <section id="roadmap" class="section roadmap-section" aria-label="90-Day Career Roadmap" hidden></section>
  </main>

  <footer class="site-footer">
    <div class="container site-footer__inner">
      <p class="site-footer__credit">Built by Muhammad Shahab | KhaniX</p>
      <p class="site-footer__note">
        Market data is a curated prototype dataset; AI output is guidance, not guarantees.
      </p>
    </div>
  </footer>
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
const resultsSection = document.querySelector('#results');
const roadmapSection = document.querySelector('#roadmap');

let formController = null;
let resultsController = null;
let roadmapController = null;
let lastRoadmapCareer = null;

function scrollToElement(el) {
  if (!el) return;
  el.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'start',
  });
}

async function runRoadmap(career) {
  const profile = formController?.getLastProfile();
  if (!career || !roadmapController || !profile) return;

  lastRoadmapCareer = career;
  roadmapController.showLoading(career.title);
  scrollToElement(roadmapSection);

  try {
    const roadmap = await generateRoadmap(profile, career);
    roadmapController.showRoadmap(roadmap, career);
    scrollToElement(roadmapSection);
  } catch (err) {
    roadmapController.showError(
      err?.message || 'Unable to generate your roadmap right now.',
      career.title
    );
    scrollToElement(roadmapSection);
  }
}

async function runAnalysis(profile) {
  if (!profile || !resultsController || !formController) return;

  formController.setSubmitting(true);
  resultsController.showLoading();

  try {
    const data = await analyzeProfile(profile);
    resultsController.showResults(data, profile);
    scrollToElement(resultsSection);
  } catch (err) {
    resultsController.showError(err?.message || 'Unable to analyze your profile right now.');
    scrollToElement(resultsSection);
  } finally {
    formController.setSubmitting(false);
  }
}

if (roadmapSection) {
  roadmapController = mountRoadmapView(roadmapSection, {
    onRetry: () => {
      if (lastRoadmapCareer) {
        runRoadmap(lastRoadmapCareer);
      }
    },
  });
}

if (resultsSection) {
  resultsController = mountResultsView(resultsSection, {
    onRetry: () => {
      const lastProfile = formController?.getLastProfile();
      if (lastProfile) {
        runAnalysis(lastProfile);
      } else {
        scrollToElement(analyzeSection);
      }
    },
    onBuildRoadmap: runRoadmap,
  });
}

if (analyzeSection) {
  formController = mountAnalyzeForm(analyzeSection, {
    onSubmit: runAnalysis,
  });
}

if (startBtn && analyzeSection) {
  startBtn.addEventListener('click', () => scrollToElement(analyzeSection));
}

window.addEventListener(
  'beforeunload',
  () => {
    roadmapController?.destroy();
    resultsController?.destroy();
    disposeScene();
  },
  { once: true }
);
