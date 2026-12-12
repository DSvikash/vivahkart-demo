---
name: web-design-guidelines
description: >-
  Review UI code for Web Interface Guidelines compliance, accessibility, performance,
  and best practices (from vudovn/antigravity-kit & vercel-labs/web-interface-guidelines).
  Use when auditing or building UI components, layouts, forms, modals, and mobile views.
---

# Web Design Guidelines

Review UI files against the official Vercel Web Interface Guidelines rules below. Output concise findings in `file:line` format and resolve issues before final delivery.

Source: https://github.com/vercel-labs/web-interface-guidelines

## Rules

### Accessibility

- Icon-only buttons need `aria-label`
- Form controls need `<label>` or `aria-label`
- Interactive elements need keyboard handlers (`onKeyDown`/`onKeyUp`)
- `<button>` for actions, `<a>`/`<Link>` for navigation (not `<div onClick>`)
- Images need `alt` (or `alt=""` if decorative)
- Decorative icons need `aria-hidden="true"`
- Async updates (toasts, validation) need `aria-live="polite"`
- Use semantic HTML (`<button>`, `<a>`, `<label>`, `<table>`) before ARIA
- Headings hierarchical `<h1>`–`<h6>`; include skip link for main content
- `scroll-margin-top` on heading anchors
- Meaningful media needs captions, transcripts, or descriptions as applicable
- Media controls need keyboard support; decorative media needs assistive-tech hiding

### Focus States

- Interactive elements need visible focus (`:focus-visible` outline/ring)
- Never `outline: none` without focus-visible replacement
- Use `:focus-visible` over `:focus` (avoid focus ring on click)
- Group focus with `:focus-within` for compound controls
- Sticky headers/footers/overlays must not cover the focused element

### Forms

- Inputs need `autocomplete` and meaningful `name`
- Use correct `type` (`email`, `tel`, `url`, `number`) and `inputmode`
- Never block paste (`onPaste` + `preventDefault`)
- Labels clickable (`htmlFor` or wrapping control)
- Disable spellcheck on emails, codes, usernames (`spellcheck="false"`)
- Checkboxes/radios: label + control share single hit target (no dead zones)
- Submit button stays enabled until request starts; spinner during request
- Errors inline next to fields; focus first error on submit
- Placeholders end with `…` and show example pattern
- `autocomplete="off"` on non-auth fields to avoid password manager triggers
- Warn before navigation with unsaved changes (`beforeunload` or router guard)

### Animation

- Honor `prefers-reduced-motion` (provide reduced variant or disable)
- Animate `transform`/`opacity` only (compositor-friendly)
- Never `transition: all`—list properties explicitly
- Set correct `transform-origin`
- SVG: transforms on `<g>` wrapper with `transform-box: fill-box; transform-origin: center`
- Animations interruptible—respond to user input mid-animation

### Typography

- `…` not `...`
- Curly quotes `“` `”` not straight `"`
- Non-breaking spaces: `10&nbsp;MB`, brand names
- Loading states end with `…`: `"Loading…"`, `"Saving…"`
- `font-variant-numeric: tabular-nums` for number columns/comparisons
- Use `text-wrap: balance` or `text-pretty` on headings

### Content Handling

- Text containers handle long content: truncation, line-clamp, or clean wrap
- Flex children need `min-width: 0` to allow text truncation
- Handle empty states cleanly

### Images & Performance

- `<img>` / thumbnails use explicit sizing or aspect-ratio to prevent CLS
- Below-fold images: `loading="lazy"`; above-fold critical images high priority
- Avoid layout thrashing (interleaved reads/writes)
- Add `<link rel="preconnect">` for external domains if any

### Navigation & State

- URL reflects state—filters, tabs, active event, selected subcategory in query params
- Links use `<a>` (Cmd/Ctrl+click, middle-click support)
- Deep-link all stateful UI (`#/event/:slug`, `#/category/:id?evt=...&sub=...`)
- Destructive actions need confirmation modal or undo window

### Touch & Interaction

- `touch-action: manipulation` (prevents double-tap zoom delay)
- `-webkit-tap-highlight-color` set intentionally
- `overscroll-behavior: contain` in modals/drawers/sheets
- Safe areas: `env(safe-area-inset-*)` on full-bleed mobile bars
- Avoid unwanted horizontal scrollbars (`overflow-x: hidden` + root cause fix)
- Flex/grid over JS measurement for layout

### Hover & Interactive States

- Buttons/links/cards need distinct `:hover` and `:focus-visible` states
- Interactive contrast clearly distinguishable from rest state
