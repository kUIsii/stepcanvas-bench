// 滚动叙事：章节主题切换、年表轴线生长、封面唱片滑出进度、迷你播放条显现、元素入场

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function initScroll(options = {}) {
  const { onMiniToggle, onActiveChapter } = options;

  const body = document.body;
  const header = document.getElementById('site-header');
  const mini = document.getElementById('mini-player');
  const rail = document.querySelector('.page-rail');
  const railNodes = Array.from(document.querySelectorAll('.rail-node'));
  const navLinks = Array.from(document.querySelectorAll('.era-nav a[data-nav]'));
  const zoneSections = Array.from(document.querySelectorAll('main [data-zone]'));
  const eras = Array.from(document.querySelectorAll('.era[data-era]'));
  const crate = document.getElementById('crate');
  const crateNodes = Array.from(document.querySelectorAll('.axis-node'));
  const heroStage = document.getElementById('turntable-wrap');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cache = {
    zone: null,
    activeId: undefined,
    scrolled: null,
    mini: null,
    crateLit: -1
  };

  // 元素入场
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // 年表直达
  railNodes.forEach((node) => {
    node.addEventListener('click', () => {
      const id = node.dataset.goto;
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  });

  function setZone(zone) {
    if (!zone || zone === cache.zone) return;
    cache.zone = zone;
    body.dataset.zone = zone;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', zone === 'dark' ? '#15110e' : '#eee3cf');
  }

  function update() {
    const vh = window.innerHeight || 720;
    const y = window.scrollY || window.pageYOffset || 0;
    const mobile = window.innerWidth < 900;

    // 顶部导航底色
    const scrolled = y > 18;
    if (scrolled !== cache.scrolled) {
      cache.scrolled = scrolled;
      header.classList.toggle('is-scrolled', scrolled);
    }

    // 当前滚动所在章节（决定页眉配色：纸色 / 炭黑）
    const line = vh * 0.4;
    let zone = cache.zone || 'light';
    for (const sec of zoneSections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= line && r.bottom > line) { zone = sec.dataset.zone; break; }
    }
    setZone(zone);

    // 当前年代章节
    let activeId = null;
    for (const era of eras) {
      const r = era.getBoundingClientRect();
      if (r.top <= vh * 0.42 && r.bottom > vh * 0.42) { activeId = era.dataset.era; break; }
    }
    if (activeId !== cache.activeId) {
      cache.activeId = activeId;
      navLinks.forEach((a) => {
        const on = a.dataset.nav === activeId;
        a.classList.toggle('is-active', on);
        if (on) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
      railNodes.forEach((n) => {
        const on = n.dataset.goto === activeId;
        n.classList.toggle('is-active', on);
        if (on) n.setAttribute('aria-current', 'true');
        else n.removeAttribute('aria-current');
      });
      onActiveChapter?.(activeId);
    }

    // 年表主轴生长
    if (rail && eras.length) {
      const first = eras[0];
      const last = eras[eras.length - 1];
      const start = first.getBoundingClientRect().top + y;
      const end = last.getBoundingClientRect().bottom + y;
      const p = clamp01((y + vh * 0.5 - start) / Math.max(1, end - start));
      rail.style.setProperty('--rail', p.toFixed(3));
    }

    // 唱片架时间轴生长
    if (crate) {
      const rect = crate.getBoundingClientRect();
      const top = rect.top + y;
      const start = top - vh * 0.8;
      const end = top + rect.height - vh * 0.42;
      const cp = clamp01((y - start) / Math.max(1, end - start));
      crate.style.setProperty('--crate-p', cp.toFixed(3));
      const thresholds = [0.04, 0.3, 0.58, 0.86];
      let lit = 0;
      thresholds.forEach((th) => { if (cp >= th) lit++; });
      if (lit !== cache.crateLit) {
        cache.crateLit = lit;
        crateNodes.forEach((n, i) => n.classList.toggle('is-lit', i < lit));
      }
    }

    // 各年代章节：封面唱片滑出 + 进度线生长
    for (const era of eras) {
      let p;
      if (mobile) {
        const visual = era.querySelector('.era-visual');
        if (!visual) continue;
        const vr = visual.getBoundingClientRect();
        p = clamp01((vh * 0.86 - vr.top) / (vh * 0.78));
      } else {
        const rect = era.getBoundingClientRect();
        const total = Math.max(1, rect.height - vh);
        p = clamp01(-rect.top / total);
      }
      const prev = typeof era._p === 'number' ? era._p : -1;
      if (Math.abs(p - prev) > 0.0015 || p === 0 || p === 1) {
        era._p = p;
        era.style.setProperty('--p', p.toFixed(3));
        const pct = era.querySelector('.era-progress-pct');
        if (pct) {
          const label = String(Math.round(p * 100)).padStart(2, '0');
          if (pct.textContent !== label) pct.textContent = label;
        }
      }
    }

    // 迷你播放条：首屏唱机滚出视口后收拢显现
    if (mini && heroStage) {
      const r = heroStage.getBoundingClientRect();
      const show = r.bottom < Math.min(170, vh * 0.24) && y > 180;
      if (show !== cache.mini) {
        cache.mini = show;
        mini.classList.toggle('is-visible', show);
        mini.setAttribute('aria-hidden', show ? 'false' : 'true');
        if (show) mini.removeAttribute('inert');
        else mini.setAttribute('inert', '');
        onMiniToggle?.(show);
      }
    }
  }

  let ticking = false;
  function requestTick() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      update();
    });
  }

  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick, { passive: true });
  update();

  return { update, refresh: requestTick };
}
