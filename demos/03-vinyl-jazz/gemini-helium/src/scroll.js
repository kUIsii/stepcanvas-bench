/**
 * 滚动叙事与视差引擎
 * - 顶部阅读进度条与年表 SVG 轴线随滚动生长
 * - 离开首屏唱机后优雅显露底部迷你播放条
 * - 章节唱片封套随滚动平滑滑出黑胶圆盘
 * - 章节数字视差位移 + IntersectionObserver 进场与导航高亮
 */

export function initScrollNarrative(opts) {
  const progressBar = document.getElementById('scroll-progress-bar');
  const axisLine = document.getElementById('axis-progress-line');
  const miniPlayer = document.getElementById('mini-player');
  const heroEl = document.getElementById('hero');
  const navLinks = Array.from(document.querySelectorAll('[data-nav-era]'));
  const axisNodes = Array.from(document.querySelectorAll('.axis-node'));
  const chapters = Array.from(document.querySelectorAll('.era-chapter'));
  const reveals = Array.from(document.querySelectorAll('.reveal'));
  const sleeveStages = Array.from(document.querySelectorAll('.sleeve-stage'));
  const chapterNumerals = Array.from(document.querySelectorAll('.chapter-numeral'));

  const axisLen = 920;

  // Reveal elements as they enter viewport
  if ('IntersectionObserver' in window) {
    const revObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    reveals.forEach((el) => revObserver.observe(el));

    // Toggle mini player visibility when scrolling past hero turntable
    const heroObserver = new IntersectionObserver(
      (entries) => {
        const heroVisible = entries[0]?.isIntersecting ?? true;
        miniPlayer.classList.toggle('is-visible', !heroVisible);
        miniPlayer.setAttribute('aria-hidden', heroVisible ? 'true' : 'false');
      },
      { threshold: 0.15 }
    );
    heroObserver.observe(heroEl);

    // Highlight active chapter in top nav & chronology axis
    const chapObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.dataset.era;
            navLinks.forEach((a) => a.classList.toggle('is-current', a.dataset.navEra === id));
            axisNodes.forEach((n) => n.classList.toggle('is-active', n.dataset.jump === `era-${id}`));
            if (opts.onChapterVisible) opts.onChapterVisible(id);
          }
        }
      },
      { threshold: 0.35 }
    );
    chapters.forEach((ch) => chapObserver.observe(ch));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  // Axis node click jumps smoothly to chapter
  axisNodes.forEach((node) => {
    node.addEventListener('click', () => {
      const target = document.getElementById(node.dataset.jump);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  // Scroll-linked parallax for progress bar, chronology axis growth, sleeve vinyl slide-out & numeral drift
  let ticking = false;
  const updateScrollFX = () => {
    ticking = false;
    const scrollY = window.scrollY || window.pageYOffset;
    const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.max(0, Math.min(1, scrollY / docMax));
    progressBar.style.width = `${(pct * 100).toFixed(2)}%`;

    if (axisLine) {
      const axisPct = Math.max(0.08, Math.min(1, pct * 1.18));
      axisLine.style.strokeDashoffset = (axisLen * (1 - axisPct)).toFixed(1);
    }

    const vh = window.innerHeight;
    for (const stage of sleeveStages) {
      const rect = stage.getBoundingClientRect();
      // Progress from bottom entering viewport (0) to middle (1)
      const p = Math.max(0, Math.min(1, (vh - rect.top) / (vh * 0.95)));
      stage.style.setProperty('--slide-pct', (p * 0.92).toFixed(3));
    }

    for (const num of chapterNumerals) {
      const rect = num.getBoundingClientRect();
      const offset = ((rect.top + rect.height / 2 - vh / 2) / vh) * -28;
      num.style.transform = `translateY(${offset.toFixed(1)}px)`;
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateScrollFX);
      }
    },
    { passive: true }
  );
  updateScrollFX();
}
