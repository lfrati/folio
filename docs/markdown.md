# Markdown syntax

## Metadata and sections

Start with a front-matter block:

```markdown
---
title: My paper
author: My name
abstract: What the paper is about.
---

# Introduction
## Background {#sec:background}
# Supporting calculations {#app:calculations}
```

| Key | Meaning |
| --- | --- |
| `title` | The title; math and other inline Markdown work |
| `author` or `authors` | A name, or names separated by commas |
| `abstract` | One line of Markdown; a longer abstract is a `::: abstract` block at the top of the text |
| `date` | Shown under the title. Defaults to today; an empty `date:` hides it |
| `lang` | The page's language, `en` by default |

Each key takes one line, with a plain or quoted value. Lines starting with `#` are comments; a `#` later in a line is part of the value. Unknown keys and other YAML forms, such as lists and `|` blocks, produce warnings.

The first two heading levels appear in the table of contents and are numbered. Add `{-}` to leave a heading unnumbered, `{#sec:id}` to give it an ID you can reference, or both as `{#sec:id -}`.

### Appendices

Give a top-level heading an ID starting with `app:`. Folio letters these headings in order and includes them in the contents. A later regular heading resumes the main section numbers. Use `{-}` for an unnumbered heading as usual.

```markdown
# Results

See @app:calculations for the proof and @sec:example for a worked example.

# Supporting calculations {#app:calculations}

## A worked example {#sec:example}
```

The links read “Appendix A” and “Appendix A.1”. A second appendix starts at B. Unnumbered headings leave the current section or appendix and its counters unchanged.

After following an internal link, use your browser's Back command. Folio briefly highlights the line where you followed the link. This works for cross-references, citations, contents entries and ordinary links to anchors in the same document. Forward navigation and direct visits leave the page unmarked.

## Math

Use `$x^2$` or `\(x^2\)` inline, and `$$ … $$` or `\[ … \]` as a block of their own for display math. An ID after the closing delimiter numbers the equation:

```markdown
$$
E = mc^2
$$ {#eq:energy}

See @eq:energy.
```

As in pandoc, a `$` opens only before a non-space, and closes only after a non-space and not before a digit, so `$20,000 and $30,000` stays text. Write `\$` for a dollar sign in text that would otherwise read as math. Display math can't contain a blank line.

Use `aligned`, `gathered`, or a starred environment for several lines. `equation`, `align`, `gather`, and `alignat` add KaTeX's own numbers, which Folio doesn't track, so they produce a warning.

A `\newcommand` in one formula carries over to later ones, so change it with `\renewcommand`.

### Symbol reminders

Use a `def` block where you introduce notation. Each line pairs one case-sensitive Latin letter (A–Z or a–z) with a short reminder. Inline Markdown, math and plugin spans work in the reminder.

```markdown
::: def
v = Speed in metres per second
t = Time in seconds
:::

At constant speed `def:v`, the distance travelled in time `def:t` is $vt$.
```

Write `` `def:v` `` wherever the reader might need a reminder. The letter appears in blue on screen. Hover, tap or tab to it to see the reminder. Escape dismisses it. Ordinary math such as `$v$` and `$vt$` stays plain in prose and figures alike.

Each mention uses the most recent preceding declaration for that letter. A missing declaration produces a build warning. The `def` block takes up no space and has no number. Use `::: definition` for a numbered statement. Symbol previews require Folio's default navigation.

Reminders can contain inline math, formatting and project-specific spans. Keep labels and sidenotes in the visible text. Folio warns and skips block attributes and sidenote markers inside a reminder.

## Statements and proofs

`theorem`, `lemma`, `proposition`, `corollary`, `conjecture`, `definition`, and `remark` work out of the box:

```markdown
::: lemma {#lem:identity title="A useful identity"}
$(x+1)^2 = x^2 + 2x + 1$.
:::

::: proof {#proof:identity}
Expand the product.
:::

See @lem:identity and @proof:identity.
```

Each statement kind has its own counter; a proof with an ID can be referenced as `@proof:identity` and appears as “Proof”. Blocks nest, and `::: endkind` closes a named enclosing block.

Add kinds, or rename and restyle the built-in ones, with `kinds` in the config. The `plain` style sets the text in italics and `defn` keeps it upright:

```js
export default {
  kinds: { claim: { name: 'Claim' }, example: { name: 'Example', style: 'defn' } },
};
```

## Tables

Wrap a Markdown table in `::: table` to give it a number, reference, and caption:

```markdown
::: table {#tab:values}
| Input | Output |
| --- | --- |
| 1 | $|x|$ |
| 2 | 4 |
Caption: Example values.
:::
```

Bars inside math don't split a cell. A caption ends at a blank line or the next block, so it can continue on the following lines.

## Figures

A container with a `fig:` ID becomes a numbered figure. `center`, `pair`, `ralign`, and `lalign` have default layout styles, and plugins can generate diagrams inside them.

```markdown
::: center {#fig:example}
![A diagram of the experiment](images/experiment.png)
Caption: The experimental setup.
:::
```

Add `.wide` to a large figure, table or interactive block, for example `::: center {#fig:example .wide}`. The default theme keeps the block centered on the prose and extends it equally into both margins when space permits. The extra width is capped at one sidenote column including its gap. Overlapping sidenotes move below the caption. Print keeps the usual column width.

Local images are resolved relative to the Markdown source and embedded as data URLs, including PNG, JPEG, GIF, SVG, WebP, AVIF, BMP, and ICO files. Remote URLs remain external; missing local images produce build warnings.

## References and sidenotes

Use `@sec:background`, `@lem:identity`, `@proof:identity`, `@eq:energy`, `@tab:values`, or `@fig:example` to link to a block and preview it on hover. Forward references work, and unresolved references produce warnings. A name without a colon that matches nothing, like `@someone`, stays plain text.

A reference needs something to show. A block with an ID but no number, such as `::: note {#note:x}`, is an anchor you can link to with `[text](#note:x)`, and `@note:x` warns.

Write `A sentence.[^detail]` and define the note with `[^detail]: More detail.` elsewhere in the document. Indent following lines to continue the note. The first mention puts matching superscript numbers in the text and the margin. Later mentions reuse the number. After a formula with an exponent, put the mark after the punctuation, as in `$x^2$,[^detail]`.

## Citations

Write `[@key]` to cite an entry in the configured `.bib` file, `[@key, p. 3]` for a page, and `[@a] [@b]` for several. Hovering a citation previews the entry, and cited entries appear in a generated references section.

```bibtex
@article{example2026,
  author = {Author, A.},
  title = {An example paper},
  journal = {Example Journal},
  year = {2026}
}
```

Folio reads what tools like arXiv, Crossref, and Zotero export: `{…}` and `"…"` values, TeX accents, and Crossref's tags in titles. A DOI, arXiv ID, or URL becomes a link. Warnings name entries that can't be read, duplicate keys, and cited entries missing a title, author, or year. `@string` macros and `#` joins also warn, so write the value out; an entry written with parentheses, as in `@misc(…)`, isn't read, and citing it reports an unknown citation.

## AI-authored passages

Wrap AI-drafted prose in `::: ai` and close it with `::: endai`:

```markdown
::: ai
A draft written by an AI agent.
::: endai
```

It is labelled **AI draft**, colored red, and marked with a left border, including its links, sidenotes, and numbers. Keep the wrapper until the human accepts the text; use `wip` separately for unfinished work.

## Other blocks

`::: alpha` gives an ordered list lettered markers, and `::: wip` marks work in progress. Unregistered block names wrap their contents in a matching CSS class.

Any block can take attributes in braces: `::: note {#id .class key="value"}`. Anything else on the opening line produces a warning, and `:::` lines inside fenced code or HTML comments mean nothing.

`::: ralign` and `::: lalign` arrange lines in aligned columns, using ` & ` between cells. `---` and `--` in prose become em and en dashes, while code, math, and bare URLs are preserved.
