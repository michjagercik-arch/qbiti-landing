// Page behaviour that doesn't need 3D: section reveals and the steps timeline.
// A classic script so it runs in every browser, even where the 3D module can't load.
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!('IntersectionObserver' in window)) {
    root.classList.remove('js');
    return;
  }

  root.classList.add('ui');

  // Fade sections in as they scroll into view.
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const siblings = [...entry.target.parentElement.querySelectorAll(':scope > [data-reveal]')];
      entry.target.style.transitionDelay = `${Math.max(0, siblings.indexOf(entry.target)) * 80}ms`;
      entry.target.classList.add('in');
      reveal.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('[data-reveal]').forEach((el) => reveal.observe(el));

  // Steps timeline: fill the line and light the dots as the section scrolls through.
  const steps = document.querySelector('.steps');
  if (steps) {
    const items = [...steps.children];
    const segs = items.length - 1;
    const paint = () => {
      const r = steps.getBoundingClientRect();
      const p = reduce ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.8 - r.top) / (innerHeight * 0.45)));
      items.forEach((li, i) => {
        li.style.setProperty('--seg', `${Math.min(1, Math.max(0, p * segs - i)) * 100}%`);
        li.classList.toggle('on', p * segs >= i - 0.02);
      });
    };
    paint();
    addEventListener('scroll', paint, { passive: true });
    addEventListener('resize', paint);
  }
})();
