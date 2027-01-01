# Design: AI Lead Qualifier

Approved on 2027-01-02.

## Intent

Enter details about a sales lead, click **Analyze**, and get a clear verdict: how good
the lead is, why, what is missing, and what to do next. The business doing the
qualifying sells AI and automation services.

The project is also a public portfolio piece, so reliability and readability are
goals in their own right.

## Goals

- A form that returns a scored verdict within seconds.
- Qualification rules written in plain English that can be edited without touching code.
- Every failure is caught, explained to the user and logged.
- A public repository that a stranger can read, run and trust.

## Non-goals

- No database or lead history.
- No user accounts. One shared password protects the live demo, because every analysis costs
  money. The owner signs in once in a popup; the lead form has no password field. The server
  then sets a signed, HTTP-only, 7 day cookie, and changing the password ends every session.
- No CRM integration or automated follow-up messages.

## Constraints

- Backend runs on Trigger.dev; frontend runs on Vercel; both deploy from GitHub.
- Built on the WAT framework: Workflows (instructions), Agent (Claude Code, which
  builds and maintains the system) and Tools (scripts).
- Model: Claude Sonnet 5.6.
- The repository is public: no secrets, real leads or personal data in it.

## Approaches considered

| Approach                                                        | Trade-off                                                             | Decision                                |
| --------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------- |
| Vercel route starts a Trigger.dev run, browser polls for status | Simple, keys stay on the server, updates every 2 seconds              | **Chosen**                              |
| Browser subscribes with Trigger.dev Realtime                    | Instant updates, but needs browser tokens and more moving parts       | Not needed for a job that takes seconds |
| Vercel route calls Claude directly                              | Fewest parts, but no retries or run history, and it skips Trigger.dev | Rejected                                |

## Architecture

```
Browser (form)
   | POST /api/analyze  + session cookie
   v
Vercel: Next.js route ---- trigger "qualify-lead" ----> Trigger.dev task
   ^                                                      | reads workflows/qualify-lead.md
   | GET /api/analyze/{runId} every 2s                    | validate -> Claude -> score
   +---------------- status + result <--------------------+
```

Claude judges each criterion. Plain code adds the scores and picks the verdict, so the
same scores always give the same verdict.

## Lead fields

Required: name, company, need. Optional: email, job title, company size, industry,
budget, timeline, lead source, notes. All text fields have length limits.

## Scoring

| Criterion          | Points |
| ------------------ | ------ |
| Need and pain      | 30     |
| Budget             | 25     |
| Decision authority | 20     |
| Timeline           | 15     |
| Company fit        | 10     |

**Hot** is 75 or more, **Warm** is 50 to 74, **Cold** is below 50. Missing information
scores low and is reported as missing.

## Sample result

A "View sample result" button shows a prepared result for a fictional lead without a
password or AI call, so visitors can see the output.

## Visual design

A light, airy product page, following a reference screenshot chosen by the owner.

- **Page order:** headline and product preview, the form and result, what a result contains,
  the three verdicts, footer.
- **Signature:** one 100-point bar split into five segments, each as wide as the criterion is
  worth and filled as far as the lead scored.
- **Colour:** white with a soft blue glow; blue to teal for the product; red, amber and sky
  blue only ever mean hot, warm and cold.
- **Type:** Instrument Sans, self-hosted. The verdict word is wide and heavy when hot,
  narrow and light when cold.
- **Honesty:** previews are built from the sample result for a made-up lead. The page shows
  no customer logos, usage figures or prices, because there are none.
- **Motion:** the bar fills once when a result arrives; off when reduced motion is set.

## Reliability

"Crash-free" does not mean outside services never fail. It means every failure is
caught, the user sees a clear message with a way to retry, and the cause is logged.

| Failure                                            | Handling                                                                    |
| -------------------------------------------------- | --------------------------------------------------------------------------- |
| Bad or oversized input                             | One Zod schema checked in the form, API route and task                      |
| Missing setting                                    | Startup check names the variable; user sees "not configured"                |
| Claude rate limit, overload or timeout             | Request timeout and limited retries with backoff                            |
| Wrong API key or bad request                       | No retry; logged                                                            |
| Claude refuses or returns an unusable shape        | Fallback model; stop reason and shape checked                               |
| Run fails, times out, is cancelled or stays queued | Every status handled                                                        |
| Network drop while waiting                         | Polling tolerates short errors, stops after 2 minutes, offers "Check again" |
| Double submit                                      | Button disabled and idempotency key; a dead earlier run is never reused     |
| Unexpected UI error                                | Recovery screens                                                            |
| Too much traffic                                   | Queue concurrency limit and a monthly spend limit in the Claude Console     |

Errors share one shape, `{ code, message, requestId }`. Logs carry request and run IDs
and never contain lead details or secrets.
