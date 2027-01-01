# AI Lead Qualifier

Helps a sales team see which leads are worth their time. Describe a lead, click **Analyze**,
and in a few seconds get a score out of 100, the reasons behind it, warning signs, questions
to ask and a next step.

**[Open the live demo](https://ai-lead-qualifier-theta.vercel.app).** "View sample result" is
open to everyone. Analyzing your own lead needs a password, because each analysis costs money.

## How it works

```mermaid
flowchart TD
    form["Step 1<br/><b>You describe a lead</b><br/>and click Analyze"]
    site["Step 2<br/><b>The website checks it</b><br/>Signed in? Anything missing?"]
    job["Step 3<br/><b>A background worker takes the job</b><br/>and retries if something hiccups"]
    ai["Step 4<br/><b>The AI reads the lead</b><br/>scores five things and says why"]
    rules["Step 5<br/><b>Fixed rules add up the points</b><br/>and pick Hot, Warm or Cold"]
    result["Step 6<br/><b>You see the answer</b><br/>score, reasons and next step"]
    guide[/"Scoring guide<br/>written in plain English"/]

    form --> site --> job --> ai --> rules --> result
    guide -.-> ai
```

The AI makes the judgment and ordinary code does the arithmetic, so the same scores always
give the same verdict. The [scoring guide](workflows/qualify-lead.md) can be edited without
touching code.

| What is judged     | Points | The question behind it                  |
| ------------------ | ------ | --------------------------------------- |
| Need and pain      | 30     | Is there a real, costly problem to fix? |
| Budget             | 25     | Is there money for it?                  |
| Decision authority | 20     | Can this person say yes?                |
| Timeline           | 15     | Do they want to start soon?             |
| Company fit        | 10     | Is the business big enough to benefit?  |

**Hot** is 75 or more, **Warm** is 50 to 74 and **Cold** is below 50.

## Tech stack

### The website

| Tool                                    | What it does here                                                                                  |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [Next.js](https://nextjs.org)           | Framework for the website and its server side. Secret keys stay on the server, out of the browser. |
| [React](https://react.dev)              | Builds the screens from reusable pieces, so the result appears without reloading the page.         |
| [Tailwind CSS](https://tailwindcss.com) | Styling toolkit that gives the page its look on phones and laptops.                                |
| [Vercel](https://vercel.com)            | Hosts the website and publishes a new version when the main branch changes.                        |

### The engine

| Tool                                                                    | What it does here                                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Trigger.dev](https://trigger.dev)                                      | Runs each analysis as a background job, retries temporary failures and keeps a history of every run. |
| [Claude Sonnet 5.6](https://www.anthropic.com/claude)                   | Anthropic's AI model. It reads the lead as an analyst would, scores it and explains each score.      |
| [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript) | The official library for calling Claude. It asks for the answer in a fixed structure.                |
| [Node.js](https://nodejs.org)                                           | Runs the code on the servers.                                                                        |

### Quality and safety

| Tool                                                             | What it does here                                                                |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [TypeScript](https://www.typescriptlang.org)                     | JavaScript with type checking, which catches many mistakes before the code runs. |
| [Zod](https://zod.dev)                                           | Checks that data has the right shape: what you type, and what the AI sends back. |
| [Vitest](https://vitest.dev)                                     | Automated tests of the logic. The AI is faked, so they cost nothing.             |
| [Playwright](https://playwright.dev)                             | Automated tests that click through the website in a real browser.                |
| [ESLint](https://eslint.org) and [Prettier](https://prettier.io) | Flag risky code and keep its layout consistent.                                  |
| [GitHub Actions](https://github.com/features/actions)            | Runs these checks on every pull request.                                         |

### How it was built

| Tool                                          | What it does here                                                                                          |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| WAT framework                                 | Keeps the project in three parts: Workflows (plain-English instructions), Agent and Tools (small scripts). |
| [Claude Code](https://claude.com/claude-code) | The AI coding agent that built the project. It is not part of the running app.                             |
| [GitHub](https://github.com)                  | Stores the code and its history.                                                                           |

## Where lead data goes

The app has no database of its own. A lead is sent to Anthropic to be analyzed, and
Trigger.dev keeps each run, including the lead and the result, in its run history.

More detail: the [design](docs/design.md) and the [implementation plan](docs/implementation-plan.md).

## Run it locally

You need Node 24 or newer, a [Trigger.dev](https://trigger.dev) project and an Anthropic API key.
For your own project, set `TRIGGER_PROJECT_REF` in the shell that runs the worker.

1. `npm install`
2. Copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`.
3. Copy `web/.env.example` to `web/.env.local`. Set `TRIGGER_SECRET_KEY` to your project's
   development key and `APP_PASSWORD` to a long password of your choice.
   A long one made of letters, numbers and hyphens is simplest: Next.js changes a value
   containing `$` or `#` unless it is quoted (see `web/.env.example`).
4. In one terminal run `npm run dev:trigger`, in another `npm run dev:web`.
5. Open <http://localhost:3000>. "View sample result" works without any keys.

Checks: `npm run check` for formatting, lint, types and tests; `npm run test:e2e` for the
browser tests, which use a faked backend and cost nothing.

## License

[MIT](LICENSE)
