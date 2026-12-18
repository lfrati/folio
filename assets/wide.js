// A numbered block has an outer figure holding its caption or number.
// Expand that wrapper once, even if a plugin nests another wide block.
(function () {
  const main = document.querySelector('main');
  const blocks = [];
  for (const el of main.querySelectorAll('.wide')) {
    const block = el.closest('figure') || el;
    if (block.closest('.folio-wide')) continue;
    block.classList.add('folio-wide');
    blocks.push(block);
  }
  if (!blocks.length) return;

  const notes = [...main.querySelectorAll('.sn-note')];
  const screen = matchMedia('screen');
  function layout() {
    if (!screen.matches) return;
    // Include the extra space beside a centred column, excluding the scrollbar.
    const space = document.documentElement.clientWidth - main.getBoundingClientRect().right;
    main.style.setProperty('--folio-right-space', Math.max(0, space) + 'px');
    if (!notes.length) return;

    const bands = blocks.map(el => el.getBoundingClientRect()).filter(r => r.height);
    let bottom = -Infinity, first = 0;
    const shifts = notes.map(note => {
      const rect = note.getBoundingClientRect();
      if (!rect.height) return 0;
      const gap = parseFloat(getComputedStyle(note).marginBottom);
      // The float stays beside its marker. Undo only its previous visual offset
      // so a shorter figure can give the space back on the next pass.
      const anchor = rect.top - (parseFloat(note.style.getPropertyValue('--folio-drop')) || 0);
      let top = Math.max(anchor, bottom);
      // Both lists are in reading order. Past figures cannot affect later notes.
      while (first < bands.length && bands[first].bottom + gap <= top) first++;
      for (let i = first; i < bands.length; i++) {
        const band = bands[i];
        if (band.top >= top + rect.height + gap) break;
        if (band.right > rect.left && band.left < rect.right) top = Math.max(top, band.bottom + gap);
      }
      bottom = top + rect.height + gap;
      return top - anchor;
    });
    notes.forEach((note, i) => note.style.setProperty('--folio-drop', shifts[i] ? shifts[i] + 'px' : ''));
  }

  // Content can change height after fonts load or an interactive figure changes view.
  // Width changes can themselves resize the observed blocks. Apply them
  // outside the observer's delivery cycle.
  const observer = new ResizeObserver(() => requestAnimationFrame(layout));
  for (const el of [document.body, main, ...blocks, ...notes]) observer.observe(el);
  screen.addEventListener('change', layout);
  layout();
})();
