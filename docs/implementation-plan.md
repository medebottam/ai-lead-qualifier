# AI Lead Qualifier Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native,
> in-session). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A web form that qualifies a sales lead with Claude through a Trigger.dev task.

**Architecture:** Next.js server routes on Vercel trigger the `qualify-lead` task and poll
its run. The task runs a pipeline of small tools: validate, assess with Claude, score in code.

**Tech Stack:** TypeScript 6 (strict), Trigger.dev 4.9, Next.js 16, React 19, Tailwind 4,
Anthropic SDK, Zod 4, Vitest, Playwright, ESLint 9, Prettier.

**Spec:** [design.md](design.md)

## Global Constraints

- Node 24 (`.nvmrc`, `engines`, Trigger.dev `runtime: "node-24"`).
- TypeScript pinned to `~6.0` and ESLint to `^9`: lint plugins do not yet support 7 and 10.
- Model `claude-sonnet-5-6`, effort set explicitly, structured output.
- Weights need 30, budget 25, authority 20, timeline 15, fit 10. Hot >= 75, warm >= 50.
- Errors are `{ code, message, requestId }`. No stack traces reach users.
- Logs carry IDs, never lead fields, passwords or keys.
- No `any`, no `console.log` outside `tools/run-local.ts` and the web logger.
- Tests never call real Claude or Trigger.dev.

## Review Focus

1. Password with non-ASCII characters: compared correctly, no crash (Task 4).
2. Empty or non-JSON request body: `invalid_input`, not a 500 (Task 4).
3. Unknown run ID or another task's run: `not_found`, never leaks output (Task 4).
4. Lead text that gives the AI instructions: treated as data; out-of-range scores clamped (Task 2).
5. Completed run whose output has the wrong shape: readable failure, not a render crash (Task 4).

---

### Task 1: Scaffold

**Files:** `package.json`, `tsconfig.base.json`, `tsconfig.json`, `eslint.config.mjs`,
`.prettierrc.json`, `.prettierignore`, `.gitignore`, `.gitattributes`, `.nvmrc`,
`.env.example`, `vitest.config.ts`, `CLAUDE.md`, `README.md`, `LICENSE`,
`.github/workflows/ci.yml`, `.github/dependabot.yml`

**Produces:** scripts `lint`, `format`, `format:check`, `typecheck`, `test`,
`check` (format:check, lint, typecheck, test), `build`, `test:e2e`, `qualify`,
`dev:trigger`, `dev:web`.

- [x] Write the files and install root dependencies
- [x] `npm run check` passes on the empty project
- [x] Scan for secrets, commit

### Task 2: Schemas, scoring and assessment (`tools/`)

**Files:** `tools/{schema,errors,env,score-lead,load-workflow,assess-lead,qualify,run-local}.ts`,
`workflows/qualify-lead.md`, `tests/tools/*.test.ts`, `tests/leads/{hot,warm,cold}.json`

**Produces:**

- `schema.ts`: `LeadSchema`, `Lead`, `CRITERIA`, `CriterionId`, `AssessmentSchema`,
  `Assessment`, `QualificationSchema`, `Qualification`, `Verdict`, `ErrorCode`,
  `ApiErrorSchema`, `ApiError`, `RunStateSchema`, `RunState` =
  `{status:"pending", phase:"queued"|"running"} | {status:"completed", result} | {status:"failed", message}`
- `env.ts`: `requireEnv<K extends string>(names: readonly K[], env?): Record<K, string>`, throws `ConfigError { missing: string[] }`
- `errors.ts`: `ConfigError`, `AssessmentError { retryable: boolean }`
- `score-lead.ts`: `scoreLead(assessment: Assessment): Qualification`
- `load-workflow.ts`: `loadWorkflow(path?: string): Promise<string>`
- `assess-lead.ts`: `assessLead(lead: Lead, deps: { client: Anthropic; workflow: string }): Promise<{ assessment: Assessment; model: string; inputTokens: number; outputTokens: number }>`
- `qualify.ts`: `qualifyLead(input: unknown, deps): Promise<{ qualification: Qualification; usage }>`

**Tests:**

- `rejects a lead without name, company or need`; `treats empty optional strings as absent`; `rejects text over its length limit`; `rejects unknown fields`
- `scores 75 as hot, 74 as warm, 50 as warm, 49 as cold`
- `clamps scores below 0 and above the maximum`
- `names every missing variable`
- `sends lead as JSON data, separate from the workflow instructions`
- `throws non-retryable AssessmentError on refusal`; `retryable on max_tokens and schema failure`
- `invalid input never calls Claude`

- [x] Check the installed Anthropic SDK types for `beta.messages.parse`, `fallbacks` and the Zod helper
- [x] Write failing tests, run, implement, run
- [x] Commit

### Task 3: Trigger.dev task

**Files:** `trigger.config.ts`, `trigger/qualify-lead.ts`, `tests/trigger/qualify-lead.test.ts`

**Produces:** task id `"qualify-lead"`, type `qualifyLeadTask`, payload
`{ lead: Lead; requestId: string }`, output `Qualification`; `maxDuration: 120`,
`retry.maxAttempts: 3`, `queue.concurrencyLimit: 5`. `additionalFiles` ships `workflows/**`.
Exports `runQualification(payload, deps?)` so the error mapping is testable.

**Tests:** `returns the qualification`; `turns permanent errors (auth, bad request, refusal,
config, invalid input) into AbortTaskRunError`; `lets temporary errors (429, 529, timeout) retry`.

- [x] Write failing tests, run, implement, run
- [x] Commit

### Task 4: Web server routes (`web/`)

**Files:** `web/{package.json,tsconfig.json,next.config.ts,postcss.config.mjs}`,
`web/lib/server/{auth,http,logger,trigger}.ts`, `web/app/api/analyze/route.ts`,
`web/app/api/analyze/[runId]/route.ts`, `tests/web/api.test.ts`

**Produces:**

- `POST /api/session` `{password}` -> `204` and a session cookie; `GET` -> `{signedIn}`;
  `DELETE` signs out
- `POST /api/analyze`, session cookie, body `Lead` -> `202 {runId, requestId}`
- `GET /api/analyze/{runId}`, same header -> `200 RunState`
- Errors: 400 `invalid_input` (with `fieldErrors`), 401 `unauthorized`, 404 `not_found`,
  413 `payload_too_large` (over 20 KB), 500 `internal_error`, 502 `upstream_unavailable`,
  503 `not_configured`
- `trigger.ts`: `startQualification(lead, requestId): Promise<string>` with an idempotency
  key from a hash of the lead and a 5 minute TTL; `getRunState(runId): Promise<RunState>`

**Tests:** one per status code above; `accepts a non-ASCII password`; `returns not_found for
another task's run`; `maps each final run status to failed`; `reports malformed output as failed`.

- [x] Write failing tests, run, implement, run
- [x] Commit

### Task 5: Web interface

**Files:** `web/app/{layout,page,error,global-error,not-found}.tsx`, `web/app/globals.css`,
`web/components/{lead-form,result-panel,score-bar,qualifier}.tsx`,
`web/lib/client/{api,draft,poll}.ts`, `web/lib/sample-result.ts`, `tests/web/client.test.ts`,
`playwright.config.ts`, `e2e/qualifier.spec.ts`

**Produces:** `signIn(password)`, `signOut()`, `getSession()`, `submitLead(lead): Promise<{runId}>`,
`pollRun(runId, {signal, intervalMs, timeoutMs}): Promise<PollOutcome>` where
`PollOutcome = {kind:"completed", result} | {kind:"failed", message} | {kind:"timeout"} | {kind:"aborted"}`.
Request failures become `ApiRequestError`; three in a row end polling.

**Tests:** `pollRun` returns on completion, survives two network errors, gives up on the
third, times out, stops when aborted, stops at once on 401. Browser tests: submit and see
result, required-field messages, sign-in popup, server error keeps typed input, sample result.

- [x] Use the frontend-design skill for the visual direction
- [x] Write failing tests, run, implement, run
- [x] `npm run build` and `npm run test:e2e` pass
- [x] Commit

### Task 6: Failure testing and live local run

- [ ] Walk the reliability table in design.md, forcing each row
- [x] Run `npm run qualify` on the three sample leads (needs an Anthropic key)
- [ ] Run Trigger.dev dev worker and web together; check in the built-in browser
- [ ] Confirm no secret in the built frontend or git history

### Task 7: Deploy and present

- [ ] Push, pull request, green CI, merge (ask before each)
- [ ] Connect Trigger.dev and Vercel to the repository
- [ ] One live lead on the Vercel URL
- [ ] README screenshots, demo link and CI badge
