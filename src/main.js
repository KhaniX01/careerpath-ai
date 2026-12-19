import './styles/tokens.css';
import './styles/global.css';

document.querySelector('#app').innerHTML = `
  <main>
    <section class="section">
      <div class="container demo-stack">
        <div class="demo-row">
          <span class="chip chip--accent">Design System</span>
          <span class="chip">Dark Premium</span>
          <span class="chip">No Frameworks</span>
        </div>

        <h1>CareerPath <span class="text-gradient">AI</span></h1>
        <p>
          Temporary demo page showcasing design tokens, fluid typography
          (Space Grotesk &amp; Inter), 8px spacing scale, mobile-first breakpoints
          (360 / 768 / 1280), and reusable component classes.
        </p>

        <div class="demo-row">
          <button class="btn-primary" type="button">Primary Action</button>
          <button class="btn-primary" type="button" disabled>Disabled State</button>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container demo-stack">
        <span class="demo-eyebrow">.glass-card</span>
        <h2>Glassmorphism Cards</h2>
        <div class="demo-grid demo-grid--3">
          <article class="glass-card demo-stack">
            <span class="chip chip--accent">01 · Surface</span>
            <h4>Backdrop Blur</h4>
            <p>Translucent navy surface with 16px backdrop blur and a subtle slate border.</p>
          </article>

          <article class="glass-card demo-stack">
            <span class="chip">02 · Accent</span>
            <h4>Violet → Cyan</h4>
            <p>Hover states elevate the card smoothly and illuminate the border with violet.</p>
          </article>

          <article class="glass-card demo-stack">
            <span class="chip">03 · Motion</span>
            <h4>Reduced Motion</h4>
            <p>All transitions, transforms, and smooth scrolling respect prefers-reduced-motion.</p>
          </article>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container demo-stack">
        <span class="demo-eyebrow">.btn-primary &amp; .chip</span>
        <h2>Interactive Primitives</h2>
        <div class="glass-card demo-stack">
          <div class="demo-row">
            <button class="btn-primary" type="button">Generate Roadmap</button>
            <button class="btn-primary" type="button">Explore Skills</button>
          </div>
          <div class="demo-row">
            <span class="chip">Frontend</span>
            <span class="chip">Machine Learning</span>
            <span class="chip">Data Science</span>
            <span class="chip chip--accent">AI Engineering</span>
            <span class="chip">Cloud Architecture</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container demo-stack">
        <span class="demo-eyebrow">tokens.css</span>
        <h2>Typography, Palette &amp; 8px Spacing</h2>
        <div class="demo-grid">
          <div class="glass-card demo-stack">
            <h1>Heading 1 · Space Grotesk</h1>
            <h2>Heading 2 · Fluid Scale</h2>
            <h3>Heading 3 · Responsive</h3>
            <h4>Heading 4 · Subheading</h4>
            <p>Body text in Inter with comfortable line-height (1.6) and muted contrast.</p>
          </div>

          <div class="glass-card demo-stack">
            <div class="demo-grid">
              <div class="demo-swatch" style="background: var(--color-bg)" title="--color-bg"></div>
              <div class="demo-swatch" style="background: var(--color-bg-elevated)" title="--color-bg-elevated"></div>
              <div class="demo-swatch" style="background: var(--color-violet)" title="--color-violet"></div>
              <div class="demo-swatch" style="background: var(--gradient-accent)" title="--gradient-accent"></div>
            </div>

            <div class="demo-stack" style="gap: var(--space-1);">
              <div class="demo-space-bar" style="width: var(--space-1);" title="8px"></div>
              <div class="demo-space-bar" style="width: var(--space-2);" title="16px"></div>
              <div class="demo-space-bar" style="width: var(--space-3);" title="24px"></div>
              <div class="demo-space-bar" style="width: var(--space-4);" title="32px"></div>
              <div class="demo-space-bar" style="width: var(--space-6);" title="48px"></div>
              <div class="demo-space-bar" style="width: var(--space-8);" title="64px"></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>
`;
