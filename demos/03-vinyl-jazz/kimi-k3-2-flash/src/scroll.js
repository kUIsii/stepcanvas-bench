// 滚动叙事与展陈交互模块
export class ScrollDirector {
  constructor({ onNavigateEra, onAudition }) {
    this.onNavigateEra = onNavigateEra;
    this.onAudition = onAudition;
    this.sections = Array.from(document.querySelectorAll('main [data-theme-section]'));
    this.miniPlayer = document.getElementById('mini-player');
    this.hero = document.getElementById('listening-room');
    this.activeChapter = 'hero';
    this.lastScrollY = 0;
    this.ticking = false;
    this.modal = document.getElementById('archive-modal');
    this.modalCloseTimer = null;
    this.lastFocused = null;

    this._bindModal();
    this._bindNavLinks();
    this._observeReveals();
    this._bindChapterButtons();

    window.addEventListener('scroll', () => {
      if (!this.ticking) {
        this.ticking = true;
        requestAnimationFrame(() => {
          this._onScroll();
          this.ticking = false;
        });
      }
    }, { passive: true });

    this._onScroll();
  }

  _bindNavLinks() {
    document.querySelectorAll('[data-scroll-target]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const sel = btn.getAttribute('data-scroll-target');
        const target = document.querySelector(sel);
        if (!target) return;
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  _bindChapterButtons() {
    document.querySelectorAll('[data-play-era]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-play-era');
        if (this.onNavigateEra) this.onNavigateEra(id);
      });
    });
    document.querySelectorAll('[data-sleeve-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const stage = btn.closest('.chapter-stage');
        if (!stage) return;
        const open = stage.classList.toggle('is-sleeve-open');
        btn.setAttribute('aria-expanded', String(open));
        const label = btn.querySelector('.sleeve-btn-label');
        if (label) label.textContent = open ? '推回唱片入封' : '抽出黑胶唱片';
      });
    });

    // 点开人物/乐器/和弦档案卡
    document.querySelectorAll('[data-dossier-open]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button') && !e.target.closest('.dossier-card-btn')) {
          // 卡片内部的试听快捷按钮
        }
        const eraId = card.getAttribute('data-era-id');
        const idx = Number(card.getAttribute('data-dossier-open'));
        this._openDossier(eraId, idx);
      });
    });

    document.querySelectorAll('[data-timeline-open]').forEach((item) => {
      item.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const eraId = item.getAttribute('data-era-id');
        const idx = Number(btn.getAttribute('data-timeline-open'));
        this._openTimeline(eraId, idx);
      });
    });
  }

  _observeReveals() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    items.forEach((n) => io.observe(n));
  }

  _onScroll() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const docHeight = document.documentElement.scrollHeight - vh;

    // 顶部进度细线
    const bar = document.getElementById('scroll-progress-fill');
    if (bar) bar.style.transform = `scaleX(${docHeight > 0 ? Math.max(0, Math.min(1, y / docHeight)) : 0})`;

    // 章节背景与前景色调同步平滑过渡（取视口中线所在章节）
    const midY = vh * 0.42;
    let current = this.sections[0];
    for (const sec of this.sections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= midY && r.bottom >= midY) { current = sec; break; }
    }
    if (current) {
      const key = current.getAttribute('data-theme-section');
      if (key !== this.activeChapter) {
        this.activeChapter = key;
        document.body.setAttribute('data-theme-section', key);
        document.querySelectorAll('.chapter-nav-btn').forEach((b) => {
          const isMatch = b.getAttribute('data-theme-key') === key || (key === 'hero' && b.getAttribute('data-theme-key') === 'hero');
          b.classList.toggle('is-active', isMatch);
        });
      }

      // 章节内部视差、封套滑出与年表轴线生长
      const r = current.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
      current.style.setProperty('--chapter-progress', progress.toFixed(4));

      const tl = current.querySelector('.timeline-list');
      if (tl) {
        const tr = tl.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (vh * 0.78 - tr.top) / Math.max(1, tr.height)));
        tl.style.setProperty('--tl-progress', p.toFixed(4));
      }

      current.querySelectorAll('[data-parallax]').forEach((node) => {
        const speed = Number(node.getAttribute('data-parallax')) || 0.08;
        const centerOffset = (r.top + r.height / 2 - vh / 2) * speed;
        node.style.transform = `translate3d(0, ${centerOffset.toFixed(1)}px, 0)`;
      });
    }

    // 底部迷你播放条：离开首屏唱机后优雅收拢显现
    if (this.hero && this.miniPlayer) {
      const threshold = this.hero.offsetHeight * 0.78;
      const show = y > threshold;
      this.miniPlayer.classList.toggle('is-visible', show);
      this.miniPlayer.setAttribute('aria-hidden', String(!show));
      document.body.classList.toggle('mini-player-active', show);
    }
    this.lastScrollY = y;
  }

  _bindModal() {
    if (!this.modal) return;
    const closeBtn = this.modal.querySelector('[data-modal-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => this.closeModal());
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal || e.target.classList.contains('modal-backdrop')) this.closeModal();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modal.classList.contains('is-open')) this.closeModal();
    });
    const auditionBtn = this.modal.querySelector('[data-modal-audition]');
    if (auditionBtn) {
      auditionBtn.addEventListener('click', () => {
        const kind = auditionBtn.getAttribute('data-audition-kind');
        const eraId = auditionBtn.getAttribute('data-audition-era');
        if (this.onAudition) {
          this.onAudition(kind, eraId);
          auditionBtn.classList.add('is-auditioning');
          clearTimeout(this.modalCloseTimer);
          this.modalCloseTimer = setTimeout(() => auditionBtn.classList.remove('is-auditioning'), 1800);
        }
      });
    }
  }

  _showModal() {
    this.lastFocused = document.activeElement;
    this.modal.classList.add('is-open');
    this.modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    const closeBtn = this.modal.querySelector('[data-modal-close]');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  closeModal() {
    if (!this.modal) return;
    this.modal.classList.remove('is-open');
    this.modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (this.lastFocused && typeof this.lastFocused.focus === 'function') {
      this.lastFocused.focus({ preventScroll: true });
    }
  }

  _fillModal({ eyebrow, title, sub, body, facts = [], quote = '', eraId, auditionKind, auditionLabel }) {
    this.modal.querySelector('[data-modal-eyebrow]').textContent = eyebrow;
    this.modal.querySelector('[data-modal-title]').textContent = title;
    this.modal.querySelector('[data-modal-sub]').textContent = sub;
    this.modal.querySelector('[data-modal-body]').textContent = body;
    this.modal.querySelector('[data-modal-quote]').textContent = quote;
    this.modal.querySelector('[data-modal-quote]').style.display = quote ? '' : 'none';
    const factsWrap = this.modal.querySelector('[data-modal-facts]');
    factsWrap.innerHTML = '';
    facts.forEach(([k, v]) => {
      const row = document.createElement('div');
      row.className = 'modal-fact-row';
      const dt = document.createElement('span');
      dt.className = 'mono';
      dt.textContent = k;
      const dd = document.createElement('strong');
      dd.textContent = v;
      row.append(dt, dd);
      factsWrap.appendChild(row);
    });
    const ab = this.modal.querySelector('[data-modal-audition]');
    ab.setAttribute('data-audition-kind', auditionKind || 'chord');
    ab.setAttribute('data-audition-era', eraId);
    ab.querySelector('.audition-btn-text').textContent = auditionLabel || '试听此声音档案';
    this._showModal();
  }

  _openDossier(eraId, idx) {
    const era = window.__GROOVE_ERAS__ ? window.__GROOVE_ERAS__.find((e) => e.id === eraId) : null;
    if (!era) return;
    const d = era.dossiers[idx];
    if (!d) return;
    this._fillModal({
      eyebrow: `${era.years} · ${d.code} · ${d.type}`,
      title: d.title,
      sub: d.sub,
      body: d.body,
      facts: d.facts,
      eraId: era.id,
      auditionKind: d.auditionKind,
      auditionLabel: d.auditionLabel
    });
  }

  _openTimeline(eraId, idx) {
    const era = window.__GROOVE_ERAS__ ? window.__GROOVE_ERAS__.find((e) => e.id === eraId) : null;
    if (!era) return;
    const t = era.timeline[idx];
    if (!t) return;
    this._fillModal({
      eyebrow: `${era.years} · TIMELINE ARCHIVE · 年表档案`,
      title: t.year,
      sub: `${t.title} — ${t.tag}`,
      body: t.detail,
      quote: `${era.titleZh} · 代表速度与律动的切片`,
      facts: [
        ['所属年代', `${era.years} ${era.titleZh}`],
        ['典型速度', era.bpmRange],
        ['核心调式', era.mode]
      ],
      eraId: era.id,
      auditionKind: 'motif',
      auditionLabel: '试听该年代的标志性主奏动机'
    });
  }
}
