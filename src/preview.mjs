import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename } from 'node:path';

// Only the served copy gets this script. Keep the current section at the
// same screen position even if material above it changes height.
function livePreview(version) {
  const { paperPosition, ...rest } = history.state ?? {};
  if (paperPosition) {
    history.replaceState(rest, '');
    window.addEventListener('load', async () => {
      await document.fonts.ready;
      requestAnimationFrame(() => {
        const { id, top, y } = paperPosition;
        const heading = id && document.getElementById(id);
        const target = heading ? scrollY + heading.getBoundingClientRect().top - top : y;
        window.scrollTo({ top: target, behavior: 'instant' });
      });
    });
  }
  const changes = new EventSource('/events');
  changes.onmessage = event => {
    if (event.data === version) return;
    changes.close();
    const heading = [...document.querySelectorAll('main :is(h1,h2,h3,h4,h5,h6)[id]')]
      .findLast(h => h.getBoundingClientRect().top <= 80);
    const position = { id: heading?.id, top: heading?.getBoundingClientRect().top, y: scrollY };
    history.replaceState({ ...history.state, paperPosition: position }, '');
    location.reload();
  };
}

/** Start a loopback-only server. The watcher supplies each completed build. */
export async function startPreview() {
  const port = process.env.PORT ?? '4173';
  if (!/^\d+$/.test(port) || Number(port) > 65535) throw new Error('PORT must be an integer from 0 to 65535.');
  const clients = new Set();
  let version = 'waiting', outputPath;
  const script = () => `<script>(${livePreview})("${version}")</script>`;
  let page = '<!doctype html><title>Folio</title>Waiting for a build. Check the terminal for errors.' + script();
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.headers.host !== host || req.method !== 'GET') return res.writeHead(403).end();
    const route = req.url.split('?')[0];
    if (route === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(`data: ${version}\n\n`);
      clients.add(res);
      res.on('close', () => clients.delete(res));
    } else if (route === '/' || route === outputPath) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
    } else {
      res.writeHead(404).end();
    }
  });
  server.listen(Number(port), '127.0.0.1');
  await once(server, 'listening');
  const host = '127.0.0.1:' + server.address().port;
  console.log(`Preview at http://${host}/`);

  return out => {
    const html = readFileSync(out, 'utf8');
    outputPath = '/' + encodeURIComponent(basename(out));
    const hash = createHash('sha256').update(html).digest('hex');
    if (hash === version) return;
    version = hash;
    const end = html.lastIndexOf('</body>');
    page = html.slice(0, end) + script() + html.slice(end);
    for (const client of clients) client.write(`data: ${version}\n\n`);
  };
}
