const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class ScrollStory {
  constructor({ onEraChange }) {
    this.onEraChange = onEraChange;
    this.hero = document.querySelector('#hero');
    this.story = document.querySelector('#story');
    this.miniPlayer = document.querySelector('#mini-player');
    this.header = document.querySelector('#site-header');
    this.sections = [...document.querySelectorAll('[data-era-section]')];
    this.navButtons = [...document.querySelectorAll('[data-era-nav]')];
    this.parallaxItems = [...document.querySelectorAll('[data-parallax]')];
    this.activeEra = 'swing';
    this.ticking = false;
    if (this.miniPlayer) this.miniPlayer.inert = true;

    this.bind();
    this.observeSections();
    this.observeReveals();
    this.update();
  }

  bind() {
    window.addEventListener('scroll', () => {
      if (this.ticking) return;
      this.ticking = true;
      requestAnimationFrame(() => {
        this.update();
        this.ticking = false;
      });
    }, { passive: true });

    window.addEventListener('resize', () => this.update(), { passive: true });

    this.navButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const era = button.dataset.eraNav;
        const section = document.querySelector(`[data-era-section="${era}"]`);
        if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  observeSections() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) this.activate(entry.target.dataset.eraSection);
      });
    }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });

    this.sections.forEach((section) => observer.observe(section));
  }

  observeReveals() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    document.querySelectorAll('[data-reveal], [data-art-reveal]').forEach((element) => observer.observe(element));
  }

  activate(era, force = false) {
    if (!era || (!force && era === this.activeEra)) return;
    this.activeEra = era;
    document.body.dataset.era = era;
    this.navButtons.forEach((button) => {
      const active = button.dataset.eraNav === era;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-current', active ? 'true' : 'false');
    });
    this.onEraChange(era);
  }

  update() {
    const scrollY = window.scrollY;
    const viewportHeight = window.innerHeight;
    const heroHeight = this.hero?.offsetHeight || viewportHeight;
    this.header?.classList.toggle('is-scrolled', scrollY > 24);
    const showMiniPlayer = scrollY > heroHeight * 0.68;
    this.miniPlayer?.classList.toggle('is-visible', showMiniPlayer);
    if (this.miniPlayer) {
      this.miniPlayer.setAttribute('aria-hidden', String(!showMiniPlayer));
      this.miniPlayer.inert = !showMiniPlayer;
    }

    if (this.story) {
      const storyTop = this.story.offsetTop;
      const storyHeight = this.story.offsetHeight;
      const progress = clamp((scrollY - storyTop + viewportHeight * 0.42) / Math.max(storyHeight - viewportHeight * 0.3, 1), 0, 1);
      document.documentElement.style.setProperty('--story-progress', progress.toFixed(4));
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.parallaxItems.forEach((element) => {
        const rect = element.getBoundingClientRect();
        if (rect.bottom < -100 || rect.top > viewportHeight + 100) return;
        const speed = Number(element.dataset.parallax || 0.05);
        const offset = clamp((rect.top + rect.height / 2 - viewportHeight / 2) * speed, -42, 42);
        element.style.setProperty('--parallax-y', `${offset.toFixed(2)}px`);
      });
    }
  }
}
