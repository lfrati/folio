// Table of contents: mark the heading nearest the top of the viewport as current.
(function () {
  const links = [...document.querySelectorAll('.toc a')];
  if (!links.length) return;
  const targets = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  if (!targets.length) return;
  function update() {
    let cur = targets[0];
    for (const t of targets) if (t.getBoundingClientRect().top <= 80) cur = t;
    links.forEach(a => a.classList.toggle('current', a.getAttribute('href') === '#' + cur.id));
  }
  document.addEventListener('scroll', update, { passive: true });
  update();
})();

// Remember the exact occurrence of an internal link. Several links can lead to
// the same destination, and a wrapped link can be followed from different lines.
(function () {
  const jumps = new Map();
  let pending, current, highlight;
  function remember(jump) {
    const key = `${performance.timeOrigin}:${jumps.size}`;
    history.replaceState({ ...history.state, folioJump: key }, '');
    jumps.set(key, jump);
    current = jump;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    let url, id;
    try {
      url = new URL(link.getAttribute('href'), document.baseURI);
      if (!url.hash || url.href.split('#')[0] !== location.href.split('#')[0]) return;
      id = decodeURIComponent(url.hash.slice(1));
    } catch { return; }
    if (!document.getElementById(id)) return;
    const rects = [...link.getClientRects()];
    if (!rects.length) return;
    const line = Math.max(0, rects.findIndex(r => event.detail && r.top <= event.clientY && event.clientY <= r.bottom));
    const jump = { from: location.href, to: url.href, parent: current, link, line,
      top: rects[line].top, x: scrollX, y: scrollY, keyboard: event.detail === 0 };
    if (jump.to === jump.from) {
      // Following the same fragment again scrolls but creates no history entry.
      history.pushState(history.state, '');
      remember(jump);
    } else pending = jump;
  });
  window.addEventListener('hashchange', event => {
    if (pending && pending.from === event.oldURL && pending.to === event.newURL && pending.to === location.href) {
      remember(pending);
    }
    pending = null;
  });

  function restore({ link, line, top, x, y, keyboard }) {
    const rects = link.getClientRects();
    if (!rects.length) return;
    const r = rects[Math.min(line, rects.length - 1)];
    const toc = link.closest('.toc');
    // Keep the source line at the same viewport height, even after reflow.
    const lineTop = toc ? r.top : scrollY + r.top;
    window.scrollTo({ left: x, top: toc ? y : lineTop - top, behavior: 'instant' });
    if (keyboard) link.focus({ preventScroll: true });

    const block = link.closest('.sn-note, p, li, td, th, h1, h2, h3, figcaption, pre') || link.parentElement;
    const column = block.getBoundingClientRect();
    const height = parseFloat(getComputedStyle(link).lineHeight) || r.height;
    const mark = document.createElement('div');
    mark.className = 'folio-return-line';
    mark.setAttribute('aria-hidden', 'true');
    Object.assign(mark.style, {
      position: toc ? 'fixed' : 'absolute',
      left: (column.left + (toc ? 0 : scrollX)) + 'px',
      top: (lineTop + (r.height - height) / 2) + 'px',
      width: column.width + 'px', height: height + 'px',
    });
    document.body.append(mark);
    highlight = mark;
    setTimeout(() => mark.remove(), 1600);
  }

  window.addEventListener('popstate', () => {
    highlight?.remove();
    const jump = current;
    current = jumps.get(history.state?.folioJump);
    // Only the reverse traversal of this particular jump is a return.
    if (!jump || pending || current !== jump.parent || location.href !== jump.from) return;
    requestAnimationFrame(() => {
      if (current === jump.parent && location.href === jump.from) restore(jump);
    });
  });
})();

// Cross-reference previews: references, citations and math symbols share a single popup.
(function () {
  let pop = null, described = null, showTimer = 0, hideTimer = 0;
  const cancel = () => { clearTimeout(showTimer); clearTimeout(hideTimer); };
  function hide() {
    cancel();
    described?.removeAttribute('aria-describedby');
    described = null;
    pop?.remove();
    pop = null;
  }
  function onHover(el, open) {
    el.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      cancel(); showTimer = setTimeout(open, 120);
    });
    el.addEventListener('pointerleave', e => {
      if (e.pointerType === 'touch') return;
      cancel(); hideTimer = setTimeout(hide, 150);
    });
  }
  // a block inside `::: ai` or `::: wip` keeps its marking when shown on its own
  function marked(target, copy) {
    const block = target.closest('.ai, .wip');
    if (!block || block === target) return copy;
    const shell = block.cloneNode(false);
    shell.removeAttribute('id');
    const label = block.querySelector(':scope > .ai-label');
    if (label) shell.append(label.cloneNode(true));
    shell.append(copy);
    return shell;
  }
  function show(anchor, target) {
    hide();
    pop = document.createElement('div');
    pop.className = 'preview';
    const definition = target instanceof HTMLTemplateElement;
    const copy = (definition ? target.content.firstElementChild : target).cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    copy.querySelectorAll('[data-folio-symbol]').forEach(el => el.removeAttribute('tabindex'));
    pop.appendChild(marked(target, copy));
    if (definition) {
      pop.classList.add('folio-def-preview');
      pop.setAttribute('role', 'tooltip');
      pop.id = 'folio-symbol-tooltip';
      described = anchor;
      described.setAttribute('aria-describedby', pop.id);
    }
    pop.addEventListener('mouseenter', cancel);
    pop.addEventListener('mouseleave', () => { hideTimer = setTimeout(hide, 150); });
    document.body.appendChild(pop);
    // below the link if there is room, else above, else as low as fits; always inside the viewport
    const r = anchor.getBoundingClientRect(), gap = 6;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let top = r.bottom + gap;
    if (top + h > window.innerHeight - gap) top = r.top - gap - h >= 0 ? r.top - gap - h : Math.max(gap, window.innerHeight - h - gap);
    const left = Math.max(gap, Math.min(r.left, window.innerWidth - w - gap));
    pop.style.top = `${top}px`;
    pop.style.left = `${left}px`;
  }
  for (const link of document.querySelectorAll('a.ref:not(.bad), a.cite:not(.bad)')) {
    onHover(link, () => {
      const target = document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
      if (target) show(link, target);
    });
    link.addEventListener('click', hide);
  }

  // Only the explicit inline spans participate. Leave ordinary math untouched.
  for (const el of document.querySelectorAll('main [data-folio-symbol]')) {
    const target = document.getElementById(el.dataset.folioSymbol);
    if (!(target instanceof HTMLTemplateElement) || el.closest('a, button')) continue;
    const open = () => show(el, target);
    el.tabIndex = 0;
    onHover(el, open);
    el.addEventListener('click', open);
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) open(); });
    el.addEventListener('blur', () => { if (el === described) hide(); });
  }
  document.addEventListener('pointerdown', e => {
    if (described && !pop.contains(e.target)) hide();
  });
  document.addEventListener('scroll', hide, { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
})();
