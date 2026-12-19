import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const STORAGE_PREFIX = 'careerpath_roadmap_progress_v1_';

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getStorageKey(careerTitle) {
  const slug = String(careerTitle || 'career')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return `${STORAGE_PREFIX}${slug}`;
}

function loadCheckedTasks(careerTitle) {
  try {
    const raw = window.localStorage.getItem(getStorageKey(careerTitle));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCheckedTasks(careerTitle, map) {
  try {
    window.localStorage.setItem(getStorageKey(careerTitle), JSON.stringify(map));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function formatRoadmapText(career, roadmap, checkedMap) {
  const lines = [];
  lines.push(`CareerPath AI — 90-Day Roadmap`);
  lines.push(`Target Career: ${career.title}`);
  if (Array.isArray(career.missing_skills) && career.missing_skills.length > 0) {
    lines.push(`Focus Skills: ${career.missing_skills.join(', ')}`);
  }
  lines.push('='.repeat(50));
  lines.push('');

  roadmap.phases.forEach((phase, pIdx) => {
    lines.push(`PHASE ${pIdx + 1}: ${phase.label.toUpperCase()}`);
    lines.push('-'.repeat(30));
    lines.push('Goals:');
    phase.goals.forEach((goal, gIdx) => {
      const done = checkedMap[`p${pIdx}_g${gIdx}`] ? 'x' : ' ';
      lines.push(`  [${done}] ${goal}`);
    });
    lines.push('');
    lines.push('Free Resources:');
    phase.free_resources.forEach((res) => {
      lines.push(`  - ${res.name} (${res.platform})`);
    });
    lines.push('');
    const projDone = checkedMap[`p${pIdx}_project`] ? 'x' : ' ';
    lines.push(`Capstone Project: [${projDone}] ${phase.project}`);
    lines.push('');
  });

  return lines.join('\n');
}

function triggerDownload(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountRoadmapView(container, { onRetry } = {}) {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeTriggers = [];

  function cleanupAnimations() {
    for (const trigger of activeTriggers) {
      try {
        trigger.kill();
      } catch {
        // ignore teardown errors
      }
    }
    activeTriggers = [];
  }

  function showLoading(careerTitle) {
    cleanupAnimations();
    container.hidden = false;
    container.innerHTML = `
      <div class="container">
        <div class="roadmap-header">
          <span class="chip chip--accent">Generating Roadmap</span>
          <h2>Building your 90-day plan for <span class="text-gradient">${escapeHtml(careerTitle || 'your role')}</span>…</h2>
        </div>

        <div class="timeline" aria-busy="true" aria-label="Loading roadmap">
          ${[1, 2, 3]
            .map(
              () => `
                <div class="timeline__item">
                  <span class="timeline__node" aria-hidden="true"></span>
                  <div class="glass-card skeleton-card">
                    <div class="skeleton skeleton--line skeleton--title"></div>
                    <div class="skeleton skeleton--line"></div>
                    <div class="skeleton skeleton--line skeleton--short"></div>
                    <div class="skeleton skeleton--line"></div>
                  </div>
                </div>
              `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function showError(message, careerTitle) {
    cleanupAnimations();
    container.hidden = false;
    container.innerHTML = `
      <div class="container">
        <div class="glass-card results-error" role="alert">
          <span class="chip results-error__chip">Roadmap Error</span>
          <h3>Couldn't build the roadmap${careerTitle ? ` for ${escapeHtml(careerTitle)}` : ''}</h3>
          <p>${escapeHtml(message || 'Something went wrong while generating your roadmap. Please try again.')}</p>
          <div class="results-error__actions">
            <button type="button" class="btn-primary" id="retry-roadmap-btn">Retry Roadmap</button>
          </div>
        </div>
      </div>
    `;

    const retryBtn = container.querySelector('#retry-roadmap-btn');
    if (retryBtn && typeof onRetry === 'function') {
      retryBtn.addEventListener('click', () => onRetry());
    }
  }

  function showRoadmap(roadmap, career) {
    cleanupAnimations();

    const phases = Array.isArray(roadmap?.phases) ? roadmap.phases : [];
    const checkedMap = loadCheckedTasks(career.title);

    const totalTasks = phases.reduce(
      (sum, phase) => sum + (Array.isArray(phase.goals) ? phase.goals.length : 0) + 1,
      0
    );

    const countCompleted = () =>
      Object.values(checkedMap).filter(Boolean).length;

    container.hidden = false;
    container.innerHTML = `
      <div class="container">
        <div class="roadmap-header">
          <span class="chip chip--accent">90-Day Action Plan</span>
          <h2>Roadmap: <span class="text-gradient">${escapeHtml(career.title)}</span></h2>
          <p>Check off tasks as you progress. Saved automatically on this device.</p>

          <div class="roadmap-toolbar">
            <span class="chip" id="roadmap-progress-chip">
              ${countCompleted()} / ${totalTasks} tasks done
            </span>
            <button type="button" class="btn-primary" id="download-roadmap-btn">
              Download roadmap
            </button>
          </div>
        </div>

        <ol class="timeline" aria-label="90-day learning roadmap timeline">
          ${phases
            .map((phase, pIdx) => {
              const goals = Array.isArray(phase.goals) ? phase.goals : [];
              const resources = Array.isArray(phase.free_resources) ? phase.free_resources : [];
              const projectKey = `p${pIdx}_project`;
              const projectChecked = Boolean(checkedMap[projectKey]);

              return `
                <li class="timeline__item roadmap-reveal">
                  <span class="timeline__node" aria-hidden="true"></span>
                  <article class="glass-card timeline__card">
                    <div class="timeline__head">
                      <span class="chip chip--accent">${escapeHtml(phase.label)}</span>
                      <span class="timeline__phase-num">Phase ${pIdx + 1}</span>
                    </div>

                    <div class="timeline__block">
                      <h3 class="timeline__subheading">Goals</h3>
                      <ul class="task-list">
                        ${goals
                          .map((goal, gIdx) => {
                            const key = `p${pIdx}_g${gIdx}`;
                            const checked = Boolean(checkedMap[key]);
                            return `
                              <li class="task-list__item ${checked ? 'is-done' : ''}">
                                <label class="task-check">
                                  <input
                                    type="checkbox"
                                    class="task-check__input"
                                    data-task-key="${key}"
                                    ${checked ? 'checked' : ''}
                                  />
                                  <span class="task-check__box" aria-hidden="true"></span>
                                  <span class="task-check__text">${escapeHtml(goal)}</span>
                                </label>
                              </li>
                            `;
                          })
                          .join('')}
                      </ul>
                    </div>

                    <div class="timeline__block">
                      <h3 class="timeline__subheading">Free Resources</h3>
                      <ul class="resource-list">
                        ${resources
                          .map(
                            (res) => `
                              <li class="resource-list__item">
                                <span class="resource-list__name">${escapeHtml(res.name)}</span>
                                <span class="chip">${escapeHtml(res.platform)}</span>
                              </li>
                            `
                          )
                          .join('')}
                      </ul>
                    </div>

                    <div class="timeline__block timeline__project ${projectChecked ? 'is-done' : ''}">
                      <h3 class="timeline__subheading">Hands-On Project</h3>
                      <label class="task-check">
                        <input
                          type="checkbox"
                          class="task-check__input"
                          data-task-key="${projectKey}"
                          ${projectChecked ? 'checked' : ''}
                        />
                        <span class="task-check__box" aria-hidden="true"></span>
                        <span class="task-check__text">${escapeHtml(phase.project)}</span>
                      </label>
                    </div>
                  </article>
                </li>
              `;
            })
            .join('')}
        </ol>
      </div>
    `;

    const progressChip = container.querySelector('#roadmap-progress-chip');
    const updateProgress = () => {
      if (progressChip) {
        progressChip.textContent = `${countCompleted()} / ${totalTasks} tasks done`;
      }
    };

    container.querySelectorAll('.task-check__input').forEach((checkbox) => {
      checkbox.addEventListener('change', () => {
        const key = checkbox.dataset.taskKey;
        checkedMap[key] = checkbox.checked;
        saveCheckedTasks(career.title, checkedMap);

        const row = checkbox.closest('.task-list__item, .timeline__project');
        if (row) {
          row.classList.toggle('is-done', checkbox.checked);
        }
        updateProgress();
      });
    });

    const downloadBtn = container.querySelector('#download-roadmap-btn');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        const slug = String(career.title || 'career')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const txt = formatRoadmapText(career, roadmap, checkedMap);
        triggerDownload(`careerpath-roadmap-${slug}.txt`, txt);
      });
    }

    // Scroll-triggered GSAP reveal animations
    if (!prefersReducedMotion) {
      const items = container.querySelectorAll('.roadmap-reveal');
      items.forEach((item) => {
        const tween = gsap.from(item, {
          y: 28,
          opacity: 0,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: item,
            start: 'top 86%',
            once: true,
          },
        });
        if (tween.scrollTrigger) {
          activeTriggers.push(tween.scrollTrigger);
        }
      });
      ScrollTrigger.refresh();
    }
  }

  return {
    showLoading,
    showError,
    showRoadmap,
    destroy: cleanupAnimations,
  };
}
