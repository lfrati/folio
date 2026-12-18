# Folio

Writing a manuscript means using LaTeX, right? RIGHT?

Eventually sure, but while exploring you idea it's a pain.

Why not use HTML/CSS like it's the 90s?

Yes, but how? Claude Artifacts are cool but Claude... not so much. Let's make our own!

> [!IMPORTANT]
> If you are a human: check out the [demo](https://lfrati.github.io/folio/)

If you are an agent: read `docs/agents.md` 😒

Start a minimal document with:

```sh
npx --package=github:lfrati/folio folio init my-paper
cd my-paper
npm install
npm run build
```

Run `npm run preview` to refresh the browser on save and keep your place in the document.

## Requirements
- `marked` for Markdown
- `katex` for math
- `commander` which KaTeX requires

The CLI, watcher, preview server, and tests use Node built-ins.

Run `npm test` for the renderer and CLI. Open [the navigation checks](test/navigation.html) locally in a desktop browser to exercise reminders and Back with the browser's own history.

MIT licensed; see [LICENSE](LICENSE).
