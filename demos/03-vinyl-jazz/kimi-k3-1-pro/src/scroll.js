export function initScroll(onEraRequest) {
  const mini = document.getElementById('mini-player');
  const hero = document.getElementById('player-stage');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => mini.classList.toggle('visible', !entry.isIntersecting && entry.boundingClientRect.top < 0));
  }, { threshold: 0.05 });
  observer.observe(hero);

  const footerObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => mini.classList.toggle('at-footer', entry.isIntersecting));
  }, { threshold: 0.08 });
  footerObserver.observe(document.querySelector('.site-footer'));

  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px' });
  document.querySelectorAll('.era-card, .instrument-card, .manifesto h2, .anatomy-heading, .colophon-copy').forEach(el => {
    el.classList.add('reveal');
    revealObserver.observe(el);
  });

  const navButtons = [...document.querySelectorAll('[data-era-link]')];
  const cards = [...document.querySelectorAll('.era-card')];
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const index = Number(entry.target.dataset.era);
        navButtons.forEach((button, i) => button.classList.toggle('active', i === index));
      }
    });
  }, { threshold: 0.3, rootMargin: '-10% 0px -40%' });
  cards.forEach(card => sectionObserver.observe(card));

  navButtons.forEach(button => button.addEventListener('click', () => {
    const index = Number(button.dataset.eraLink);
    onEraRequest(index, false);
    document.getElementById(`era-${index}`).scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));

  let ticking = false;
  const parallax = () => {
    const scrollY = window.scrollY;
    if (scrollY < window.innerHeight && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const sleeve = document.getElementById('record-sleeve');
      sleeve.style.transform = `translateY(${scrollY * 0.1}px) rotate(${-8 - Math.min(4, scrollY * 0.01)}deg)`;
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(parallax); ticking = true; }
  }, { passive: true });
}
