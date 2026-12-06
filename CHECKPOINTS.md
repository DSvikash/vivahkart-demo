# VivahKart Checkpoints & Architecture Recovery Log

This log records named Git checkpoints and validated build milestones inside the `vivahkart-demo` repository so work can always be audited or restored safely.

## Active Checkpoints

| Checkpoint Tag | Build | Scope & Status | Verified Surfaces |
|---|---|---|---|
| `checkpoint-v0-pre-multievent` | `v72` (`ed12a26`) | Locked Hindu-wedding single-flow baseline (full-bleed HD tiles, clickable subcategory subpages, multi-surface cart removal, 12/12 Node test suites). | Desktop `1280×800`, Mobile `393×852` |
| `checkpoint-v1-10tiles-restored` | `v74` | **Module 1:** Restored exact 10 Event Type tiles on Homepage & `Start Planning Now` (`Wedding`, `Engagement`, `Anniversary`, `Corporate`, `Birthday`, `Baby Shower`, `Kitty Party`, `Haldi`, `Mehendi`, `Other / More Events`). Wedding flow preserved locked as-is. | Desktop `5×2` & Mobile `2×5` grid |
| `checkpoint-v2-e2e-flows` | `v74` | **Modules 2–4:** Dedicated visual-first `#/event/:slug` web pages (zero dead-white backgrounds), strict theme/category/partner isolation across all 10 events, single-source sync with `Start Planning Now`, standardized Silver/Gold/Platinum quick-picker & state sync through Cart -> Direct Payment -> Booking Confirmed. Passed all 5 independent live E2E journeys (`Wedding`, `Corporate`, `Anniversary`, `Haldi`, `Mehendi`) on Desktop & Mobile (`393×852`). | 13/13 Node suites + Chromium Desktop & Mobile E2E |
| `checkpoint-v3-aws-portable` | `v74` | **Module 5:** Modular `/config/events/*.json` single-source event configs, `.env.example`, `package.json`, `scripts/build.js` (`npm run build` emitting AWS S3 / CloudFront / Amplify / ECS portable `dist/`). | `npm run build` + `npm test` + `dist/` bundle |

## AWS Deployment Quickstart

```bash
npm run build      # Validates all 10 config/events/*.json files, emits js/events-bundle.js & dist/
npm test           # Executes all 13 automated regression & multi-event E2E test suites
# Deploy dist/ to AWS S3 + CloudFront, AWS Amplify, or serve statically on ECS
```
