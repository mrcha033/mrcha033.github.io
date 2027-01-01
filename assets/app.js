(() => {
  'use strict';
  document.body.classList.remove('no-js');
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];

  // The mark at the right edge stands where the reader is on the page.
  const mark = $('.position');
  if (mark) {
    let queued = false;
    const place = () => {
      queued = false;
      const room = document.documentElement.scrollHeight - innerHeight;
      mark.hidden = room < 40;
      mark.style.setProperty('--p', Math.min(1, Math.max(0, scrollY / Math.max(1, room))));
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(place); } }, { passive: true });
    new ResizeObserver(place).observe(document.body);
    place();
  }

  const search = $('#note-search');
  if (search) {
    const cards = $$('.journal-card');
    const filters = $$('.filter');
    let category = 'all';
    const updateNotes = () => {
      const query = search.value.trim().toLocaleLowerCase();
      let count = 0;
      cards.forEach(card => {
        const visible = (category === 'all' || card.dataset.category === category) && card.textContent.toLocaleLowerCase().includes(query);
        card.hidden = !visible;
        if (visible) count++;
      });
      $('#journal-count').textContent = `${count} ${count === 1 ? 'piece' : 'pieces'}`;
      $('#empty-state').hidden = count !== 0;
      filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === category)));
    };
    filters.forEach(b => b.addEventListener('click', () => { category = b.dataset.filter; updateNotes(); }));
    search.addEventListener('input', updateNotes);
    $('#reset-search').addEventListener('click', () => { category = 'all'; search.value = ''; updateNotes(); search.focus(); });
  }
  $('#print-cv')?.addEventListener('click', () => window.print());
})();
