# Black Tax

This file is read at the start of every Claude Code session. Keep it short.

## Token efficiency rules

Goal: minimise unnecessary token use, API cost and context without compromising code quality.

**Before every action, ask: is this necessary to complete the user's request? If not, don't do it.**

1. **Model selection:** Haiku for simple tasks and quick questions. Sonnet for everyday coding, debugging and implementation. Opus only for complex reasoning, architecture and difficult problems.
2. **Context:** Don't scan the entire project unnecessarily; inspect only files relevant to the current task. Don't read generated folders (`node_modules`, `dist`, `build`). Don't reread files already understood. Use `/compact` when a conversation gets lengthy. Start a new conversation for an unrelated task.
3. **Coding:** Identify the relevant files before changing anything. Make targeted changes, not whole-file rewrites. Preserve existing functionality and architecture. Don't modify unrelated components. Avoid unnecessary refactoring or feature additions. Reuse existing components, functions and styles.
4. **Testing:** Run only tests relevant to the change. Don't run the full suite repeatedly, or rerun passing tests unless something changed. Report errors concisely.
5. **Communication:** Keep responses short and factual. No lengthy explanations of straightforward changes. Don't repeat what is established. Summarise what changed, which files were modified and any outstanding issues. Ask questions only when clarification is genuinely necessary.
6. **Documentation:** Keep the project guide below up to date. Update it when a significant architectural change occurs.
7. **Task management:** Break large tasks into small independent stages: understand the requirement, identify relevant files, implement, run targeted tests, report completion. Skip unnecessary planning or investigation for straightforward tasks.

Prioritise efficient execution, minimal context, targeted code changes and reliable results.

## Project guide

**Overview:** Black Tax Budgeting Tool: helps South Africans plan family financial obligations, budget, and compare grocery prices.

**Stack:** Next.js 15 (App Router, Turbopack), React 19, TypeScript, Tailwind 4, Radix UI. Playwright collects shop prices.

**Key files**
- `src/app/page.tsx`: the whole app screen. `src/app/api/prices/route.ts`: serves the prices.
- `src/lib/financial-data.ts`: brackets, categories, items and tips. `src/components/ui/`: shared pieces.
- `tests/*-prices.spec.ts`: price collectors, one per shop, not unit tests. `tests/utils/`: product matching.
- `outputs/*.json`: the collected prices.

**Conventions:** Figures and texts go in `financial-data.ts`. Reuse `src/components/ui/`.

**Build and deploy:** `npm install`, `npm run dev` (port 3002), `npm run build`, `npm run lint`. Collect prices with `npm run scrape:<shop>` (needs Playwright browsers); avoid `scrape:all` unless every shop is needed. The Vercel project `black-tax` was deployed by hand, not by a push.

**Limitations:** Prices are only as fresh as the last collection, and collectors break when a shop changes its site. There are two Next.js config files, `next.config.js` and `next.config.ts`; keep one.
