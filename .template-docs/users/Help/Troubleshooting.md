# Troubleshooting

Common issues and what to do about them. For most errors, the fastest fix is to copy the error message and ask Claude Code directly.

---

## Setup Issues

### "Module not found" errors or missing dependencies

If you see import errors after cloning the project, ask Claude Code:

> "I'm seeing module not found errors. Can you fix my dependencies?"

### Port 3000 is already in use

Another process is using port 3000. Ask Claude Code:

> "Port 3000 is already in use. Can you free it up?"

### `.env.local` not loading

Check the following:

- [ ] File is named exactly `.env.local` (not `.env.local.txt` or `.env`)
- [ ] File is inside the `web/` folder (same level as `package.json`)
- [ ] Dev server was restarted after the file was created or changed
- [ ] Variable names are spelled correctly (they are case-sensitive)

See [Environment Variables](./Environment-Variables.md) for more detail.

### Dev server won't start or keeps crashing

Ask Claude Code:

> "My dev server won't start. Here's the error: [paste error]"

---

## Build and Test Issues

Build errors, TypeScript errors, failing tests, and lint warnings are handled automatically by Claude Code through the quality gate process.

If you see one of these errors:
1. Run `/quality-check` in Claude Code to get a full status report
2. Or paste the error directly into Claude Code and ask it to fix it

See [Quality Gates](./Quality-Gates.md) for more detail on what each gate checks.

### End-of-epic browser tests: the Chromium download is slow or stuck

At the end of each epic, Claude Code runs **browser tests** — they open your app in a real browser and click through it. The first time, this needs a one-time copy of the Chromium browser (about 130 MB). Claude Code starts this download **automatically in the background** the first time you run `/start`, so it's usually ready by the time the tests run and you never notice it.

If it seems stuck or takes a while:

- **It's a big one-time download with no progress bar,** so it can look frozen when it isn't. Give it a few minutes — it runs in the background, so you can keep working while it finishes.
- **To run it yourself** (or if it never finished), open a terminal in the project and run:
  ```bash
  cd web && npx playwright install chromium
  ```
- **On Linux, if the download finishes but the tests still can't open the browser** (the error mentions a missing library such as `libnss3.so`), the browser needs a few system libraries installed once. This needs admin rights, so it's a manual step Claude Code won't do for you:
  ```bash
  cd web && sudo npx playwright install-deps chromium
  ```
- **Behind a company network or proxy** and the download can't connect? Point it at your proxy, then re-run the install — for example `export HTTPS_PROXY=http://your-proxy:port` (macOS/Linux) or `$env:HTTPS_PROXY="http://your-proxy:port"` (Windows PowerShell).
- **Testing on a fresh virtual machine each time?** The browser is stored outside your project folder, so a brand-new VM re-downloads it every time. To skip the wait, install it once with the command above and bake it into your VM image or snapshot so future machines already have it.

There's no web page to download the browser from — the command above **is** the official installer. Full details: [Playwright browsers documentation](https://playwright.dev/docs/browsers).

---

## Quality Gate Failures

### Security vulnerabilities (Gate 2)

Ask Claude Code:

> "npm audit is showing vulnerabilities. Can you fix them?"

Claude Code will assess each one and fix what can be safely resolved.

### Pre-commit check blocking a commit (Gate 3)

The commit was blocked because a code quality check didn't pass. Ask Claude Code:

> "My commit is being blocked by pre-commit checks. Can you fix the issues?"

---

## Getting Help

For any error not covered here:

1. Copy the full error message
2. Ask Claude Code: *"I'm getting this error: [paste error]. What's wrong and how do I fix it?"*

Claude Code has access to your full codebase and all documentation and can diagnose most issues directly.
