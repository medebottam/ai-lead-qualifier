# AI Lead Qualifier

Enter a sales lead, click **Analyze**, and get a scored verdict with reasons,
missing information and a recommended next step.

> Work in progress. Screenshots and a live demo will be added after deployment.

- **Frontend:** Next.js on Vercel
- **Backend:** Trigger.dev tasks
- **AI:** Claude Sonnet 5.6
- **Structure:** the WAT framework (Workflows, Agent, Tools)

See the [design](docs/design.md) and the [implementation plan](docs/implementation-plan.md).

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
