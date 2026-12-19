import gsap from 'gsap';
import {
  Chart,
  RadarController,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import skillsMarket from '../../data/skills-market.json';

Chart.register(
  RadarController,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

const GAUGE_RADIUS = 46;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clampScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function findMatchingRole(careerTitle) {
  const target = (careerTitle || '').trim().toLowerCase();
  if (!target) return null;

  const exact = skillsMarket.roles.find((r) => r.title.toLowerCase() === target);
  if (exact) return exact;

  const partial = skillsMarket.roles.find(
    (r) => r.title.toLowerCase().includes(target) || target.includes(r.title.toLowerCase())
  );
  if (partial) return partial;

  const targetWords = new Set(target.split(/[^a-z0-9]+/).filter((w) => w.length > 2));
  let bestRole = null;
  let bestHits = 0;

  for (const role of skillsMarket.roles) {
    const roleWords = role.title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const hits = roleWords.filter((w) => targetWords.has(w)).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestRole = role;
    }
  }

  return bestHits > 0 ? bestRole : null;
}

function userHasSkill(userSkillsLower, requiredSkill) {
  const reqLower = requiredSkill.toLowerCase();
  if (userSkillsLower.includes(reqLower)) return true;
  return userSkillsLower.some(
    (u) => (u.length >= 2 && reqLower.includes(u)) || (reqLower.length >= 2 && u.includes(reqLower))
  );
}

function buildRadarData(career, profile) {
  const matchedRole = findMatchingRole(career.title);
  const userSkills = Array.isArray(profile?.skills) ? profile.skills : [];
  const userSkillsLower = userSkills.map((s) => s.trim().toLowerCase());

  let skillLabels;
  if (matchedRole && Array.isArray(matchedRole.required_skills) && matchedRole.required_skills.length > 0) {
    skillLabels = matchedRole.required_skills.slice(0, 8);
  } else {
    const fallbackSet = new Set([
      ...(Array.isArray(career.missing_skills) ? career.missing_skills : []),
      ...userSkills,
    ]);
    skillLabels = Array.from(fallbackSet).slice(0, 8);
  }

  if (skillLabels.length < 3) {
    skillLabels = [...skillLabels, 'Problem Solving', 'Communication', 'Git'].slice(0, 3);
  }

  const requiredValues = skillLabels.map(() => 100);
  const userValues = skillLabels.map((skill) => (userHasSkill(userSkillsLower, skill) ? 100 : 0));

  return { labels: skillLabels, requiredValues, userValues };
}

function shortenLabel(label) {
  return label.length > 14 ? `${label.slice(0, 12)}…` : label;
}

export function mountResultsView(container, { onRetry, onBuildRoadmap } = {}) {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeCharts = [];

  function destroyCharts() {
    for (const chart of activeCharts) {
      try {
        chart.destroy();
      } catch {
        // ignore teardown errors
      }
    }
    activeCharts = [];
  }

  function showLoading() {
    destroyCharts();
    container.hidden = false;
    container.innerHTML = `
      <div class="container">
        <div class="results-header">
          <span class="chip chip--accent">Analyzing Profile</span>
          <h2>Mapping your career paths…</h2>
        </div>

        <div class="glass-card skeleton-summary" aria-busy="true" aria-label="Loading analysis summary">
          <div class="skeleton skeleton--line skeleton--title"></div>
          <div class="skeleton skeleton--line"></div>
          <div class="skeleton skeleton--line skeleton--short"></div>
        </div>

        <div class="results-grid" aria-busy="true" aria-label="Loading career matches">
          ${[1, 2, 3]
            .map(
              () => `
                <article class="glass-card skeleton-card">
                  <div class="skeleton-card__top">
                    <div class="skeleton skeleton--circle"></div>
                    <div class="skeleton-card__meta">
                      <div class="skeleton skeleton--line skeleton--title"></div>
                      <div class="skeleton skeleton--line skeleton--short"></div>
                    </div>
                  </div>
                  <div class="skeleton skeleton--line"></div>
                  <div class="skeleton skeleton--line skeleton--short"></div>
                  <div class="skeleton skeleton--chart"></div>
                  <div class="skeleton skeleton--button"></div>
                </article>
              `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function showError(message) {
    destroyCharts();
    container.hidden = false;
    container.innerHTML = `
      <div class="container">
        <div class="glass-card results-error" role="alert">
          <span class="chip results-error__chip">Analysis Error</span>
          <h3>Couldn't complete the analysis</h3>
          <p>${escapeHtml(message || 'Something went wrong while analyzing your profile. Please try again.')}</p>
          <div class="results-error__actions">
            <button type="button" class="btn-primary" id="retry-analysis-btn">Retry Analysis</button>
          </div>
        </div>
      </div>
    `;

    const retryBtn = container.querySelector('#retry-analysis-btn');
    if (retryBtn && typeof onRetry === 'function') {
      retryBtn.addEventListener('click', () => onRetry());
    }
  }

  function showResults(data, profile) {
    destroyCharts();

    const careers = Array.isArray(data?.top_careers) ? data.top_careers : [];
    const strengths = Array.isArray(data?.strengths) ? data.strengths : [];
    const summary = data?.skill_gap_summary || '';

    container.hidden = false;
    container.innerHTML = `
      <div class="container">
        <div class="results-header">
          <span class="chip chip--accent">Your Career Matches</span>
          <h2>Top Paths for <span class="text-gradient">Your Profile</span></h2>
        </div>

        <div class="glass-card results-summary results-reveal">
          <div class="results-summary__grid">
            <div class="results-summary__col">
              <h3 class="results-summary__heading">Skill Gap Summary</h3>
              <p class="results-summary__text">${escapeHtml(summary)}</p>
            </div>
            <div class="results-summary__col">
              <h3 class="results-summary__heading">Your Strengths</h3>
              <ul class="strengths-list">
                ${strengths
                  .map(
                    (strength) => `
                      <li class="strengths-list__item">
                        <span class="strengths-list__dot" aria-hidden="true"></span>
                        <span>${escapeHtml(strength)}</span>
                      </li>
                    `
                  )
                  .join('')}
              </ul>
            </div>
          </div>
        </div>

        <div class="results-grid">
          ${careers
            .map((career, index) => {
              const score = clampScore(career.match_score);
              const missing = Array.isArray(career.missing_skills) ? career.missing_skills : [];
              const gradientId = `gauge-grad-${index}`;

              return `
                <article class="glass-card career-card results-reveal" data-career-index="${index}">
                  <div class="career-card__header">
                    <div class="gauge" role="img" aria-label="Match score ${score} out of 100">
                      <svg class="gauge__svg" viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
                        <defs>
                          <linearGradient id="${gradientId}" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#8b5cf6" />
                            <stop offset="100%" stop-color="#22d3ee" />
                          </linearGradient>
                        </defs>
                        <circle
                          class="gauge__track"
                          cx="60"
                          cy="60"
                          r="${GAUGE_RADIUS}"
                        />
                        <circle
                          class="gauge__progress"
                          cx="60"
                          cy="60"
                          r="${GAUGE_RADIUS}"
                          stroke="url(#${gradientId})"
                          stroke-dasharray="${GAUGE_CIRCUMFERENCE.toFixed(2)}"
                          stroke-dashoffset="${GAUGE_CIRCUMFERENCE.toFixed(2)}"
                          data-target-score="${score}"
                        />
                      </svg>
                      <span class="gauge__value" data-score-counter="${score}">0%</span>
                    </div>

                    <div class="career-card__titles">
                      <span class="career-card__rank">Match #${index + 1}</span>
                      <h3 class="career-card__title">${escapeHtml(career.title)}</h3>
                    </div>
                  </div>

                  <p class="career-card__why">${escapeHtml(career.why)}</p>

                  <div class="career-card__salary">
                    <span class="career-card__label">Salary Outlook</span>
                    <span class="career-card__salary-text">${escapeHtml(career.salary_note)}</span>
                  </div>

                  <div class="radar-wrap">
                    <span class="career-card__label">Your Skills vs Required Skills</span>
                    <div class="radar-canvas-box">
                      <canvas
                        id="radar-chart-${index}"
                        aria-label="Radar chart comparing your skills to required skills for ${escapeHtml(career.title)}"
                      ></canvas>
                    </div>
                  </div>

                  <div class="career-card__missing">
                    <span class="career-card__label">Missing Skills</span>
                    <div class="chip-group">
                      ${
                        missing.length > 0
                          ? missing.map((skill) => `<span class="chip">${escapeHtml(skill)}</span>`).join('')
                          : `<span class="chip chip--accent">No major gaps</span>`
                      }
                    </div>
                  </div>

                  <div class="career-card__actions">
                    <button
                      type="button"
                      class="btn-primary career-card__cta"
                      data-roadmap-index="${index}"
                    >
                      Build my roadmap
                    </button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    // Initialize Chart.js radar charts
    careers.forEach((career, index) => {
      const canvas = container.querySelector(`#radar-chart-${index}`);
      if (!canvas) return;

      const { labels, requiredValues, userValues } = buildRadarData(career, profile);
      const shortLabels = labels.map(shortenLabel);

      const chart = new Chart(canvas, {
        type: 'radar',
        data: {
          labels: shortLabels,
          datasets: [
            {
              label: 'Required skills',
              data: requiredValues,
              fill: true,
              backgroundColor: 'rgba(139, 92, 246, 0.14)',
              borderColor: 'rgba(167, 139, 250, 0.85)',
              borderWidth: 2,
              pointBackgroundColor: '#a78bfa',
              pointBorderColor: '#060913',
              pointRadius: 3,
            },
            {
              label: 'Your skills',
              data: userValues,
              fill: true,
              backgroundColor: 'rgba(34, 211, 238, 0.24)',
              borderColor: '#22d3ee',
              borderWidth: 2,
              pointBackgroundColor: '#67e8f9',
              pointBorderColor: '#060913',
              pointRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: prefersReducedMotion ? false : { duration: 600 },
          scales: {
            r: {
              min: 0,
              max: 100,
              ticks: {
                display: false,
                stepSize: 50,
              },
              grid: {
                color: 'rgba(148, 163, 184, 0.18)',
              },
              angleLines: {
                color: 'rgba(148, 163, 184, 0.18)',
              },
              pointLabels: {
                color: '#cbd5e1',
                font: {
                  family: 'Inter, system-ui, sans-serif',
                  size: 10,
                },
              },
            },
          },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                color: '#94a3b8',
                boxWidth: 10,
                boxHeight: 10,
                padding: 12,
                font: {
                  family: 'Inter, system-ui, sans-serif',
                  size: 11,
                },
              },
            },
            tooltip: {
              callbacks: {
                title: (items) => {
                  const idx = items[0]?.dataIndex ?? 0;
                  return labels[idx] || '';
                },
                label: (ctx) => `${ctx.dataset.label}: ${ctx.raw === 100 ? 'Yes' : 'Gap'}`,
              },
            },
          },
        },
      });

      activeCharts.push(chart);
    });

    // Wire "Build my roadmap" buttons
    container.querySelectorAll('[data-roadmap-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.roadmapIndex);
        const chosenCareer = careers[idx];
        if (typeof onBuildRoadmap === 'function') {
          onBuildRoadmap(chosenCareer);
        } else {
          console.log('Build my roadmap chosen career:', chosenCareer);
        }
      });
    });

    // Animate cards & circular gauges
    const progressCircles = Array.from(container.querySelectorAll('.gauge__progress'));
    const scoreCounters = Array.from(container.querySelectorAll('[data-score-counter]'));

    if (prefersReducedMotion) {
      progressCircles.forEach((circle) => {
        const targetScore = Number(circle.dataset.targetScore);
        const offset = GAUGE_CIRCUMFERENCE * (1 - targetScore / 100);
        circle.style.strokeDashoffset = String(offset);
      });
      scoreCounters.forEach((el) => {
        el.textContent = `${el.dataset.scoreCounter}%`;
      });
      return;
    }

    gsap.from(container.querySelectorAll('.results-reveal'), {
      y: 24,
      opacity: 0,
      duration: 0.65,
      ease: 'power3.out',
      stagger: 0.12,
      clearProps: 'transform,opacity',
    });

    progressCircles.forEach((circle, i) => {
      const targetScore = Number(circle.dataset.targetScore);
      const targetOffset = GAUGE_CIRCUMFERENCE * (1 - targetScore / 100);

      gsap.to(circle, {
        strokeDashoffset: targetOffset,
        duration: 1.0,
        delay: 0.2 + i * 0.12,
        ease: 'power3.out',
      });
    });

    scoreCounters.forEach((el, i) => {
      const targetScore = Number(el.dataset.scoreCounter);
      const proxy = { value: 0 };

      gsap.to(proxy, {
        value: targetScore,
        duration: 1.0,
        delay: 0.2 + i * 0.12,
        ease: 'power3.out',
        onUpdate: () => {
          el.textContent = `${Math.round(proxy.value)}%`;
        },
      });
    });
  }

  function clear() {
    destroyCharts();
    container.innerHTML = '';
    container.hidden = true;
  }

  return {
    showLoading,
    showError,
    showResults,
    clear,
    destroy: destroyCharts,
  };
}
