import gsap from 'gsap';
import skillsMarket from '../../data/skills-market.json';

const TOTAL_STEPS = 3;

const EDUCATION_OPTIONS = [
  'High School / Intermediate',
  'Undergraduate Student',
  "Bachelor's Degree",
  "Master's Degree",
  'PhD / Doctorate',
  'Self-Taught / Bootcamp',
];

const EXPERIENCE_OPTIONS = [
  'No experience yet (Student / Beginner)',
  'Less than 1 year',
  '1–2 years',
  '3–5 years',
  '5+ years',
];

const INTEREST_OPTIONS = [
  'AI & Machine Learning',
  'Web Development',
  'Mobile Apps',
  'Data & Analytics',
  'Cybersecurity',
  'Cloud & DevOps',
  'UI/UX Design',
  'Freelancing',
  'Automation & No-Code',
  'E-Commerce',
];

const LOCATION_OPTIONS = ['Pakistan', 'Remote', 'Global'];

const ALL_SKILLS = Array.from(
  new Set(skillsMarket.roles.flatMap((role) => role.required_skills))
).sort((a, b) => a.localeCompare(b));

const ROLE_TITLES = skillsMarket.roles.map((role) => role.title);

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function mountAnalyzeForm(container, { onSubmit } = {}) {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Single source of truth for the multi-step form
  const state = {
    currentStep: 1,
    skills: [],
    education: '',
    experience: '',
    interests: [],
    targetRole: '',
    location: 'Pakistan',
    errors: {},
    status: 'idle', // 'idle' | 'analyzing'
  };

  let activeSuggestionIndex = -1;
  let currentSuggestions = [];

  container.innerHTML = `
    <div class="container">
      <div class="analyze-header">
        <span class="chip chip--accent">Skill Gap Analyzer</span>
        <h2>Tell us where you are</h2>
        <p>Answer three quick steps and we'll map your profile against in-demand roles.</p>
      </div>

      <div class="glass-card analyze-card">
        <div class="progress" aria-label="Form progress">
          <div class="progress__meta">
            <span id="progress-step-label" class="progress__label">Step 1 of ${TOTAL_STEPS}</span>
            <span id="progress-percent" class="progress__percent">33%</span>
          </div>
          <div
            id="progress-track"
            class="progress__track"
            role="progressbar"
            aria-label="Analysis form progress"
            aria-valuemin="1"
            aria-valuemax="${TOTAL_STEPS}"
            aria-valuenow="1"
          >
            <div id="progress-fill" class="progress__fill" style="width: 33.333%"></div>
          </div>
          <ol class="progress__steps" aria-label="Steps">
            <li class="progress__step is-active" data-step-indicator="1">1. Skills</li>
            <li class="progress__step" data-step-indicator="2">2. Background</li>
            <li class="progress__step" data-step-indicator="3">3. Goal &amp; Location</li>
          </ol>
        </div>

        <form id="analyze-form" novalidate>
          <!-- Step 1: Skills -->
          <div class="form-step" data-step="1">
            <div class="field">
              <label class="field__label" for="skill-input">
                Your current skills <span class="field__required" aria-hidden="true">*</span>
              </label>
              <p class="field__hint" id="skill-hint">
                Type to search skills from the dataset and press Enter to add. Add at least one skill.
              </p>

              <div class="tag-input-box" id="skill-tags-wrapper">
                <div class="tag-list" id="skill-tag-list" aria-live="polite"></div>
                <div class="autocomplete">
                  <input
                    id="skill-input"
                    class="tag-input"
                    type="text"
                    autocomplete="off"
                    placeholder="e.g. Python, React, SQL, Figma..."
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded="false"
                    aria-controls="skill-suggestions"
                    aria-describedby="skill-hint skill-error"
                  />
                  <ul
                    id="skill-suggestions"
                    class="autocomplete__list"
                    role="listbox"
                    aria-label="Suggested skills"
                    hidden
                  ></ul>
                </div>
              </div>

              <div class="quick-skills" aria-label="Popular skills">
                <span class="quick-skills__label">Quick add:</span>
                ${['Python', 'JavaScript', 'SQL', 'React', 'Figma', 'HTML', 'CSS', 'Git']
                  .map(
                    (skill) =>
                      `<button type="button" class="chip quick-skill-btn" data-quick-skill="${escapeHtml(skill)}">+ ${escapeHtml(skill)}</button>`
                  )
                  .join('')}
              </div>

              <p class="field__error" id="skill-error" role="alert" aria-live="assertive"></p>
            </div>
          </div>

          <!-- Step 2: Education, Experience, Interests -->
          <div class="form-step" data-step="2" hidden>
            <div class="field-grid">
              <div class="field">
                <label class="field__label" for="education-select">
                  Education level <span class="field__required" aria-hidden="true">*</span>
                </label>
                <select
                  id="education-select"
                  class="field__control"
                  name="education"
                  aria-describedby="education-error"
                >
                  <option value="">Select education level...</option>
                  ${EDUCATION_OPTIONS.map(
                    (opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
                  ).join('')}
                </select>
                <p class="field__error" id="education-error" role="alert" aria-live="assertive"></p>
              </div>

              <div class="field">
                <label class="field__label" for="experience-select">
                  Experience <span class="field__required" aria-hidden="true">*</span>
                </label>
                <select
                  id="experience-select"
                  class="field__control"
                  name="experience"
                  aria-describedby="experience-error"
                >
                  <option value="">Select experience level...</option>
                  ${EXPERIENCE_OPTIONS.map(
                    (opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
                  ).join('')}
                </select>
                <p class="field__error" id="experience-error" role="alert" aria-live="assertive"></p>
              </div>
            </div>

            <fieldset class="field" aria-describedby="interests-error">
              <legend class="field__label">
                Areas of interest <span class="field__required" aria-hidden="true">*</span>
              </legend>
              <p class="field__hint">Select one or more areas you'd like to grow toward.</p>
              <div class="chip-group" id="interest-group">
                ${INTEREST_OPTIONS.map(
                  (interest) =>
                    `<button type="button" class="chip interest-btn" data-interest="${escapeHtml(interest)}" aria-pressed="false">${escapeHtml(interest)}</button>`
                ).join('')}
              </div>
              <p class="field__error" id="interests-error" role="alert" aria-live="assertive"></p>
            </fieldset>
          </div>

          <!-- Step 3: Target Role & Location -->
          <div class="form-step" data-step="3" hidden>
            <div class="field">
              <label class="field__label" for="target-role-select">
                Target role <span class="field__optional">(optional)</span>
              </label>
              <p class="field__hint">Leave blank if you want recommendations across all roles.</p>
              <select id="target-role-select" class="field__control" name="targetRole">
                <option value="">No preference — suggest best matches</option>
                ${ROLE_TITLES.map(
                  (title) => `<option value="${escapeHtml(title)}">${escapeHtml(title)}</option>`
                ).join('')}
              </select>
            </div>

            <fieldset class="field" aria-describedby="location-error">
              <legend class="field__label">
                Preferred work location <span class="field__required" aria-hidden="true">*</span>
              </legend>
              <div class="radio-cards">
                ${LOCATION_OPTIONS.map(
                  (loc) => `
                    <label class="radio-card">
                      <input
                        type="radio"
                        name="location"
                        value="${escapeHtml(loc)}"
                        ${loc === state.location ? 'checked' : ''}
                      />
                      <span class="radio-card__label">${escapeHtml(loc)}</span>
                    </label>
                  `
                ).join('')}
              </div>
              <p class="field__error" id="location-error" role="alert" aria-live="assertive"></p>
            </fieldset>
          </div>

          <!-- Analyzing Status -->
          <div id="analyzing-status" class="analyzing-banner" role="status" aria-live="polite" hidden>
            <span class="spinner" aria-hidden="true"></span>
            <div>
              <strong>Analyzing...</strong>
              <p class="analyzing-banner__sub">Comparing your skills with market roles.</p>
            </div>
          </div>

          <!-- Form Navigation -->
          <div class="form-actions">
            <button type="button" id="prev-step-btn" class="btn-secondary" hidden>
              Back
            </button>
            <div class="form-actions__spacer"></div>
            <button type="button" id="next-step-btn" class="btn-primary">
              Next Step
            </button>
            <button type="submit" id="submit-btn" class="btn-primary" hidden>
              Analyze My Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  `;

  // Element references
  const form = container.querySelector('#analyze-form');
  const stepPanels = Array.from(container.querySelectorAll('.form-step'));
  const stepIndicators = Array.from(container.querySelectorAll('[data-step-indicator]'));
  const progressTrack = container.querySelector('#progress-track');
  const progressFill = container.querySelector('#progress-fill');
  const progressLabel = container.querySelector('#progress-step-label');
  const progressPercent = container.querySelector('#progress-percent');

  const skillInput = container.querySelector('#skill-input');
  const skillTagList = container.querySelector('#skill-tag-list');
  const skillSuggestions = container.querySelector('#skill-suggestions');
  const skillError = container.querySelector('#skill-error');

  const educationSelect = container.querySelector('#education-select');
  const educationError = container.querySelector('#education-error');
  const experienceSelect = container.querySelector('#experience-select');
  const experienceError = container.querySelector('#experience-error');
  const interestButtons = Array.from(container.querySelectorAll('.interest-btn'));
  const interestsError = container.querySelector('#interests-error');

  const targetRoleSelect = container.querySelector('#target-role-select');
  const locationInputs = Array.from(container.querySelectorAll('input[name="location"]'));
  const locationError = container.querySelector('#location-error');

  const prevBtn = container.querySelector('#prev-step-btn');
  const nextBtn = container.querySelector('#next-step-btn');
  const submitBtn = container.querySelector('#submit-btn');
  const analyzingBanner = container.querySelector('#analyzing-status');

  // --- Rendering helpers ---
  function renderProgress() {
    const pct = Math.round((state.currentStep / TOTAL_STEPS) * 100);
    progressLabel.textContent = `Step ${state.currentStep} of ${TOTAL_STEPS}`;
    progressPercent.textContent = `${pct}%`;
    progressTrack.setAttribute('aria-valuenow', String(state.currentStep));
    progressFill.style.width = `${(state.currentStep / TOTAL_STEPS) * 100}%`;

    stepIndicators.forEach((el) => {
      const stepNum = Number(el.dataset.stepIndicator);
      el.classList.toggle('is-active', stepNum === state.currentStep);
      el.classList.toggle('is-complete', stepNum < state.currentStep);
      if (stepNum === state.currentStep) {
        el.setAttribute('aria-current', 'step');
      } else {
        el.removeAttribute('aria-current');
      }
    });

    prevBtn.hidden = state.currentStep === 1;
    nextBtn.hidden = state.currentStep === TOTAL_STEPS;
    submitBtn.hidden = state.currentStep !== TOTAL_STEPS;
  }

  function renderSkillTags() {
    skillTagList.innerHTML = state.skills
      .map(
        (skill) => `
          <span class="chip chip--accent skill-tag">
            <span>${escapeHtml(skill)}</span>
            <button
              type="button"
              class="skill-tag__remove"
              data-remove-skill="${escapeHtml(skill)}"
              aria-label="Remove ${escapeHtml(skill)}"
            >&times;</button>
          </span>
        `
      )
      .join('');
  }

  function renderErrors() {
    skillError.textContent = state.errors.skills || '';
    educationError.textContent = state.errors.education || '';
    experienceError.textContent = state.errors.experience || '';
    interestsError.textContent = state.errors.interests || '';
    locationError.textContent = state.errors.location || '';

    skillInput.setAttribute('aria-invalid', state.errors.skills ? 'true' : 'false');
    educationSelect.setAttribute('aria-invalid', state.errors.education ? 'true' : 'false');
    experienceSelect.setAttribute('aria-invalid', state.errors.experience ? 'true' : 'false');
  }

  function closeSuggestions() {
    skillSuggestions.hidden = true;
    skillSuggestions.innerHTML = '';
    skillInput.setAttribute('aria-expanded', 'false');
    skillInput.removeAttribute('aria-activedescendant');
    activeSuggestionIndex = -1;
    currentSuggestions = [];
  }

  function updateSuggestions(query) {
    const trimmed = query.trim().toLowerCase();
    const existingLower = new Set(state.skills.map((s) => s.toLowerCase()));

    currentSuggestions = ALL_SKILLS.filter(
      (skill) =>
        !existingLower.has(skill.toLowerCase()) &&
        (trimmed === '' || skill.toLowerCase().includes(trimmed))
    ).slice(0, 8);

    if (currentSuggestions.length === 0) {
      closeSuggestions();
      return;
    }

    activeSuggestionIndex = -1;
    skillSuggestions.innerHTML = currentSuggestions
      .map(
        (skill, idx) => `
          <li
            id="skill-opt-${idx}"
            class="autocomplete__item"
            role="option"
            aria-selected="false"
            data-suggestion="${escapeHtml(skill)}"
          >${escapeHtml(skill)}</li>
        `
      )
      .join('');
    skillSuggestions.hidden = false;
    skillInput.setAttribute('aria-expanded', 'true');
  }

  function highlightSuggestion(index) {
    const items = Array.from(skillSuggestions.querySelectorAll('.autocomplete__item'));
    items.forEach((item, idx) => {
      const selected = idx === index;
      item.classList.toggle('is-active', selected);
      item.setAttribute('aria-selected', String(selected));
    });
    if (index >= 0 && items[index]) {
      skillInput.setAttribute('aria-activedescendant', items[index].id);
      items[index].scrollIntoView({ block: 'nearest' });
    } else {
      skillInput.removeAttribute('aria-activedescendant');
    }
  }

  function addSkill(rawSkill) {
    const cleaned = rawSkill.trim();
    if (!cleaned) return;

    const canonical =
      ALL_SKILLS.find((s) => s.toLowerCase() === cleaned.toLowerCase()) || cleaned;
    const alreadyAdded = state.skills.some(
      (s) => s.toLowerCase() === canonical.toLowerCase()
    );

    if (!alreadyAdded) {
      state.skills.push(canonical);
      delete state.errors.skills;
      renderSkillTags();
      renderErrors();
    }

    skillInput.value = '';
    closeSuggestions();
  }

  function removeSkill(skillToRemove) {
    state.skills = state.skills.filter((s) => s !== skillToRemove);
    renderSkillTags();
  }

  // --- Validation ---
  function validateStep(step) {
    const errors = {};

    if (step === 1) {
      if (state.skills.length === 0) {
        errors.skills = 'Please add at least one skill to continue.';
      }
    } else if (step === 2) {
      if (!state.education) {
        errors.education = 'Please select your education level.';
      }
      if (!state.experience) {
        errors.experience = 'Please select your experience level.';
      }
      if (state.interests.length === 0) {
        errors.interests = 'Please select at least one area of interest.';
      }
    } else if (step === 3) {
      if (!state.location) {
        errors.location = 'Please choose a preferred work location.';
      }
    }

    state.errors = errors;
    renderErrors();
    return Object.keys(errors).length === 0;
  }

  // --- Animated Step Transition ---
  function goToStep(nextStep) {
    if (nextStep === state.currentStep || nextStep < 1 || nextStep > TOTAL_STEPS) return;

    const direction = nextStep > state.currentStep ? 1 : -1;
    const currentPanel = stepPanels[state.currentStep - 1];
    const nextPanel = stepPanels[nextStep - 1];

    const finishTransition = () => {
      currentPanel.hidden = true;
      nextPanel.hidden = false;
      state.currentStep = nextStep;
      renderProgress();

      const focusTarget = nextPanel.querySelector('input, select, button');
      if (focusTarget) focusTarget.focus({ preventScroll: true });

      if (!prefersReducedMotion) {
        gsap.fromTo(
          nextPanel,
          { opacity: 0, x: direction * 24 },
          { opacity: 1, x: 0, duration: 0.35, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
      }
    };

    if (prefersReducedMotion) {
      finishTransition();
      return;
    }

    gsap.to(currentPanel, {
      opacity: 0,
      x: direction * -20,
      duration: 0.2,
      ease: 'power2.in',
      onComplete: () => {
        gsap.set(currentPanel, { clearProps: 'transform,opacity' });
        finishTransition();
      },
    });
  }

  // --- Event wiring ---
  skillInput.addEventListener('input', () => {
    updateSuggestions(skillInput.value);
  });

  skillInput.addEventListener('focus', () => {
    if (skillInput.value.trim().length > 0) {
      updateSuggestions(skillInput.value);
    }
  });

  skillInput.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      if (skillSuggestions.hidden) {
        updateSuggestions(skillInput.value);
      }
      if (currentSuggestions.length > 0) {
        event.preventDefault();
        activeSuggestionIndex = (activeSuggestionIndex + 1) % currentSuggestions.length;
        highlightSuggestion(activeSuggestionIndex);
      }
    } else if (event.key === 'ArrowUp') {
      if (currentSuggestions.length > 0) {
        event.preventDefault();
        activeSuggestionIndex =
          (activeSuggestionIndex - 1 + currentSuggestions.length) % currentSuggestions.length;
        highlightSuggestion(activeSuggestionIndex);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeSuggestionIndex >= 0 && currentSuggestions[activeSuggestionIndex]) {
        addSkill(currentSuggestions[activeSuggestionIndex]);
      } else if (skillInput.value.trim()) {
        addSkill(skillInput.value);
      }
    } else if (event.key === 'Escape') {
      closeSuggestions();
    } else if (event.key === 'Backspace' && skillInput.value === '' && state.skills.length > 0) {
      removeSkill(state.skills[state.skills.length - 1]);
    }
  });

  skillSuggestions.addEventListener('mousedown', (event) => {
    const item = event.target.closest('[data-suggestion]');
    if (item) {
      event.preventDefault();
      addSkill(item.dataset.suggestion);
      skillInput.focus();
    }
  });

  skillInput.addEventListener('blur', () => {
    window.setTimeout(closeSuggestions, 120);
  });

  skillTagList.addEventListener('click', (event) => {
    const removeBtn = event.target.closest('[data-remove-skill]');
    if (removeBtn) {
      removeSkill(removeBtn.dataset.removeSkill);
      skillInput.focus();
    }
  });

  container.querySelectorAll('[data-quick-skill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      addSkill(btn.dataset.quickSkill);
      skillInput.focus();
    });
  });

  educationSelect.addEventListener('change', () => {
    state.education = educationSelect.value;
    if (state.education) {
      delete state.errors.education;
      renderErrors();
    }
  });

  experienceSelect.addEventListener('change', () => {
    state.experience = experienceSelect.value;
    if (state.experience) {
      delete state.errors.experience;
      renderErrors();
    }
  });

  interestButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const interest = btn.dataset.interest;
      const isSelected = state.interests.includes(interest);
      if (isSelected) {
        state.interests = state.interests.filter((item) => item !== interest);
      } else {
        state.interests.push(interest);
      }
      const nextPressed = !isSelected;
      btn.setAttribute('aria-pressed', String(nextPressed));
      btn.classList.toggle('chip--accent', nextPressed);
      if (state.interests.length > 0) {
        delete state.errors.interests;
        renderErrors();
      }
    });
  });

  targetRoleSelect.addEventListener('change', () => {
    state.targetRole = targetRoleSelect.value;
  });

  locationInputs.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        state.location = radio.value;
        delete state.errors.location;
        renderErrors();
      }
    });
  });

  prevBtn.addEventListener('click', () => {
    state.errors = {};
    renderErrors();
    goToStep(state.currentStep - 1);
  });

  nextBtn.addEventListener('click', () => {
    if (validateStep(state.currentStep)) {
      goToStep(state.currentStep + 1);
    }
  });

  let lastProfile = null;

  function setSubmitting(isSubmitting) {
    state.status = isSubmitting ? 'analyzing' : 'idle';
    submitBtn.disabled = isSubmitting;
    submitBtn.textContent = isSubmitting ? 'Analyzing...' : 'Analyze My Profile';
    prevBtn.disabled = isSubmitting;
    nextBtn.disabled = isSubmitting;
    analyzingBanner.hidden = !isSubmitting;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validateStep(3)) return;

    const profile = {
      skills: [...state.skills],
      education: state.education,
      experience: state.experience,
      interests: [...state.interests],
      targetRole: state.targetRole || null,
      location: state.location,
    };

    lastProfile = profile;

    if (typeof onSubmit === 'function') {
      onSubmit(profile);
      return;
    }

    setSubmitting(true);
    console.log('CareerPath AI Profile:', profile);
  });

  renderProgress();

  return {
    state,
    setSubmitting,
    getLastProfile: () => lastProfile,
  };
}
