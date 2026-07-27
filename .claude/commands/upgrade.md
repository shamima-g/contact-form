---
description: Upgrade an existing project to a newer version of the Stadium Builder template — updates the workflow machinery, merges the mixed template/project files, performs any needed migrations, and fixes up the result autonomously on a branch, then applies it to main once the user approves.
---

You are upgrading this project to a newer version of the template.

**Run this autonomously.** The user is a non-developer — do **not** surface technical
decisions, config diffs, guardrail changes, or migration steps for them to act on;
they won't know what to do with them. Handle everything yourself, **including the git**:
mixed-file merges, guardrail updates, config changes, quality-check failures, and the
commit + merge. The user has exactly **two** decisions, both plain yes/no: approve
*starting* the upgrade (Step 1) and approve *applying* it (Step 9). They never read a diff
or run a git command — that's how the rest of the workflow already treats them (BUILD
commits for them; epic completion merges for them on a one-tap confirmation). Halt to ask
**only** on a genuine always-halt condition (see [agent-autonomy.md](../shared/agent-autonomy.md)
Tier 4) — never for routine upgrade work. **Never merge to `main` without the Step 9
confirmation, and never auto-merge.**

**Keep it moving and visible.** Before each slow step — cloning the template,
`npm install`, `/migrate-legacy`, the build — tell the user in one line what's happening
and that it may take a few minutes, so a long run reads as progress, not a hang.

**Batch your investigation.** The upgrade is a long dependency chain, so the main
avoidable cost is round-trips. Prefer one combined command over many small ones — diff
*all* flagged files in a single command, check several paths at once — and reuse the
template clone from Step 3 (don't clone again). Don't inspect files one at a time.

---

## Step 0: Guard — safe to upgrade?

```bash
git rev-parse --abbrev-ref HEAD
git status --porcelain
test -f template-version.json && echo "stamped" || echo "no-stamp"
```

Proceed only if on `main` (default branch), the tree is clean, and no epic is mid-BUILD.
If not, tell the user the one specific thing to do first (e.g. "finish or shelve the
in-flight epic, then run `/upgrade` again") and stop. A missing version stamp just means
this is the first upgrade — fine (see Step 2).

---

## Step 1: Pick the target version

Find the latest template version. Prefer `gh` (it also gives the release notes); if `gh`
isn't authenticated or installed, fall back to an anonymous tag lookup — the upgrade itself
is fetched by `git`, not `gh`, so it doesn't need `gh` to proceed:

```bash
gh release view --repo stadium-software/stadium-8 --json tagName,name,body 2>/dev/null \
  || git ls-remote --tags --refs --sort=-v:refname https://github.com/stadium-software/stadium-8.git 'v*' | head -1
```

- **`gh` worked** → you have the `<tag>` plus a one-line summary of what it brings.
- **`gh` unavailable, tag lookup worked** → the target `<tag>` is the `refs/tags/<tag>` on
  the printed line. You have no release notes — tell the user the version, that the
  "what's new" details need `gh`, and that the upgrade will apply **locally** at the end
  (no pull request; see Step 9).
- **Both failed** (no network / repo unreachable) → say so plainly and stop; an upgrade
  needs to reach the template repo.

Get a single go-ahead: `AskUserQuestion` — *"Upgrade this project to `<tag>`? I'll do
everything on a branch, run the checks, and apply it once you give the go-ahead."*

Then create the branch:

```bash
git checkout -b chore/upgrade-<tag>
```

---

## Step 2: Establish the diff base

Read `template-version.json` with the Read tool. If it exists (the committed version
marker, present in every clone from a version that ships it), its `templateRef` is the
**base** — the version this project last applied. Note it: in Step 5 you'll diff the
template's own `base → target` to see exactly which template lines changed, so the
`CLAUDE.md` merge touches only those. No marker = a project from before the marker existed:
there's no base, so in Step 5 compare the target template against the project's current
files and be conservative on the mixed files.

---

## Step 3: Apply the template — one deterministic pass

Tell the user you're fetching the template and applying the update (a few seconds), then:

```bash
node .claude/scripts/apply-template.js --ref <tag> --keep-clone --report generated-docs/upgrade-report.md
```

Auto-approved, so no prompts — and it does the bulk in **one pass** so you don't hand-copy
files. It: applies template **machinery**; applies **guardrails** (`settings.json`, hooks,
`.github/workflows/`); **prunes retired** machinery files; and reconciles **`web/`
additively** — adds missing config/tooling and new `package.json` dependencies/scripts,
never overwriting an existing `web/` file and never touching `web/src|e2e|public`. It also
writes the version stamp.

`--keep-clone` makes it print `TEMPLATE_DIR=<path>` (the fetched template) to stderr —
**reuse that path for every diff/merge in Steps 4–5; do not clone again.** Then read the
report file (`generated-docs/upgrade-report.md`) — it's your work list for Steps 4–5.
Guardrails are already applied (flagged for the diff review); you do **not** hand-apply
them or ask the user about them.

---

## Step 4: `web/` — finish what the applier flagged

The applier already added missing `web/` config and merged `package.json` additions. Two
small things remain:

- **Refresh the lockfile:** tell the user this may take a minute, then `(cd web && npm install)`.
- **Merge any flagged config — in one pass:** if the report's *"changed upstream but left
  untouched"* list is non-empty, diff them **all at once** against the template clone
  (`TEMPLATE_DIR` from Step 3) in a single command, then apply the updates in one edit pass
  — take the template version for files the project hasn't customised, preserve customisation
  where it exists (usually only `next.config.ts` / `tsconfig.json`). Don't diff them one at a
  time, and don't re-clone. If the list is empty, skip this.

Never touch `web/src/`, `web/e2e/`, `web/public/`, or root app files like `proxy.ts`.

---

## Step 5: Merge the mixed files (judgment)

Update only the template-owned parts; preserve everything the project added. Do this
yourself — never ask.

- **`CLAUDE.md`** — update the template sections (the numbered **Critical Rules** and the
  **Policies** list) to match the target; leave every project-specific section and edit
  exactly as-is. To see precisely what the template changed, use the Step 2 base: the Step 3
  clone is shallow (target only), so fetch just the base tag into it (cheap — not a
  re-clone) and diff `base → target`:
  ```bash
  git -C "$TEMPLATE_DIR" fetch --depth 1 --quiet origin "refs/tags/<base>:refs/tags/<base>"
  git -C "$TEMPLATE_DIR" diff "<base>" "<target>" -- CLAUDE.md
  ```
  Apply only those template-section changes. If there's no base marker (or the base tag
  can't be fetched — e.g. the target is a branch, not a tag), compare the target's
  `CLAUDE.md` against the project's and be conservative. If you genuinely can't tell whether
  a section is template or project, **preserve it** and note it in the Step 9 summary as
  handled — do not ask the user.
- **`.gitignore`** — add template entries the project lacks; never remove the project's.

---

## Step 6: Migrate workflow state (if the model changed)

If the release notes indicate a workflow-model change, run `/migrate-legacy` — it converts
the project's state on this branch. Otherwise skip.

---

## Step 7: Leave the user's working code alone

Do **not** rewrite the project's existing code or tests to adopt a new approach, and do
**not** remove a dependency the project still uses. When a release deprecates something
(e.g. `vitest-axe` in v1.0.0), **leave it in place**: keep the dependency installed so the
existing tests keep passing, and let only *new* tests the workflow writes use the new
approach. Rewriting working tests is slow, risks breaking them, and isn't something the
user needs — so don't. It's not a user task either; don't surface it.

---

## Step 8: Verify and self-heal

Dependencies were already installed in Step 4. Tell the user you're running the checks
(the build can take a few minutes), then run `(cd web && npm test)` and `/quality-check`.
Run each gate **once** and read its combined output — don't re-run a gate that passed or
split one into per-command probes; that's wasted round-trips.

**If a gate fails, fix it yourself** (bounded loop, up to 3 rounds, like BUILD). Triage a
red **test** in one look — almost every post-upgrade failure is one of these two, so
decide fast; don't spend many steps investigating:

- **Orphaned template test** — it imports or spawns a file the upgrade *retired* (e.g. a
  test under `web/src/__tests__/scripts/` for a removed `.github/scripts/*.js`). The target
  is gone, so the test is dead — **delete it.** No need to check git history or re-run to
  confirm; if the file it references no longer exists, that's enough.
- **Pre-existing failure** — it only exercises the project's own app code under `web/src/`,
  which the upgrade never touched. It predates the upgrade — **leave it** (Step 7) and note
  it in the handoff. One glance at what it tests is enough; don't prove causation by
  re-running against the old config. **First rule out that the upgrade caused it:** if the
  failure traces to a dependency the upgrade bumped or a `web/` config change it merged
  (rather than the test's own app logic), it's a regression to fix — not a pre-existing failure.

Anything else is a genuine upgrade regression (lint/type error, behaviour drift) — fix and
re-run. Fix only what a gate actually **fails** on; don't make discretionary changes like
`npm audit fix` for advisories the security gate doesn't block on. Escalate only if you
still can't reach green after real effort **and** it's a genuine always-halt condition.

---

## Step 9: Commit, apply, and hand off

The branch now holds the finished upgrade and the checks pass. Commit it, show the user in
plain language what changed, and apply it to `main` on a single confirmation — the same
shape as an epic's PR + merge ([continue.md](continue.md) B7.2). **Do the git yourself;
never ask the user to review a diff or run a git command.**

**9.1 — Commit the upgrade on the branch.** Remove the transient report first (it's a
work-list for Steps 4–5, not project history), then commit everything in one commit:

```bash
rm -f generated-docs/upgrade-report.md
git add -A
git commit -m "chore: upgrade template to <tag>"
```

**9.2 — Show the plain-language summary of what you did:**

```
Upgraded to <tag> on branch chore/upgrade-<tag> — ready to apply.

Handled for you:
  - Brought the workflow files up to date (<N> updated), including the settings, hooks, and automated checks
  - Added the new packages and web/ settings the update needs — nothing of yours was removed
  - Updated CLAUDE.md, keeping your own project notes
  - Left your existing working code and tests alone
  - <fixed <thing> so the tests and quality checks pass | tests and quality checks pass>
```

**9.3 — Decide how to apply.** Two ways to land the branch; pick based on what's available:

```bash
git remote -v
gh auth status 2>/dev/null && echo "gh: ok" || echo "gh: unavailable"
```

- **Pull-request path** — use it **only when there's a remote AND `gh: ok`**. It runs CI on
  the change before it lands (worthwhile, since the upgrade touches guardrails and CI).
- **Local path** — use it otherwise (no remote, or `gh` unavailable). Git only, no PR, no
  CI. This is the fallback that keeps `/upgrade` working for users who don't have `gh` set
  up. Tell the user in one line which path you're taking.

**9.4 — Pull-request path only: push, open the PR, wait for CI.**

```bash
git push -u origin chore/upgrade-<tag>
gh pr create --base main --head chore/upgrade-<tag> \
  --title "chore: upgrade template to <tag>" \
  --body "<the 9.2 summary>"
gh pr checks --watch
```

- If a **check fails** (red CI), surface it with `AskUserQuestion` — "Re-run the checks"
  (rerun the failed run with `gh run rerun --failed <run-id>`, taking `<run-id>` from
  `gh pr checks`, then re-watch with `gh pr checks --watch`) or "Diagnose it" (show the
  failing output). Don't push it past a red CI silently.
- If a **`gh` command itself errors** (not authenticated, no permission, etc.), don't stop —
  fall back to the **local path**: tell the user the pull-request route wasn't available and
  continue with the local merge in 9.5.

**9.5 — Confirm, then apply.** `AskUserQuestion`: *"The upgrade is ready and all checks
pass. Apply it to your project (merge into main)?"*

- **"Hold off — I'll apply it later"** → emit *"The upgrade is committed on
  `chore/upgrade-<tag>`. Apply it any time by asking me to merge that branch."* and stop.
- **"Apply it now"** → merge, then clean up:
  - *Pull-request path:*
    ```bash
    # Use the merge method the repo allows (merge commit, else squash); deletes the branch:
    gh pr merge --merge --delete-branch || gh pr merge --squash --delete-branch
    git checkout main && git pull origin main
    git branch -D chore/upgrade-<tag>
    ```
    If **every** `gh pr merge` method is rejected, merge locally instead — but the branch is
    already pushed and the PR is open, so this fallback must also sync the remote and close
    the PR (a plain local merge would leave `origin/main` behind and the PR dangling):
    ```bash
    git checkout main
    git merge --no-ff -m "chore: upgrade template to <tag>" chore/upgrade-<tag>
    git push origin main
    git push origin --delete chore/upgrade-<tag>   # closes the PR and removes the branch
    git branch -d chore/upgrade-<tag>
    ```
  - *Local path (no remote, or `gh` unavailable):*
    ```bash
    git checkout main
    git merge --no-ff -m "chore: upgrade template to <tag>" chore/upgrade-<tag>
    git branch -d chore/upgrade-<tag>
    ```

**Orchestrator never auto-merges.** Merging to `main` always needs the explicit
confirmation above — the same rule the workflow already follows at epic completion
([continue.md](continue.md) B7.2).

**9.6 — Done:**

```
Upgrade to <tag> applied to main.
```

Then stop.

---

## DO

- Run the whole thing autonomously, including the commit + merge; the user's only tasks are approving the start (Step 1) and approving the apply (Step 9).
- Guard first (Step 0); keep all work on the `chore/upgrade-<tag>` branch until the Step 9 merge.
- Merge `CLAUDE.md` preserving project content; when unsure, preserve and note it — don't ask.
- Leave the user's working code/tests alone; keep deprecated-but-working deps in place.
- Fix quality-check / test failures yourself (bounded fix loop, like BUILD).
- Search scoped source dirs when you need to check references — never the whole repo.

## DON'T

- Don't surface technical decisions, config diffs, guardrail changes, or migration steps
  to the user. The only things you ask are the two plain approvals (start, then apply) —
  never a diff review or a git command.
- Don't `Write`/`Edit` files under `.claude/` for the bulk update — the applier delivers
  them auto-approved.
- Don't overwrite `web/src/`, `web/e2e/`, `web/public/`, `documentation/`, or `generated-docs/`.
- Don't rewrite the user's tests/code, and don't remove anything from `package.json` — additions only.
- Don't scan the whole repo for references — it includes `node_modules` and is very slow;
  use scoped searches on source dirs (prefer ripgrep / the fast search tools).
- Don't halt except on a genuine always-halt condition; don't merge to `main` without the Step 9 confirmation, and never auto-merge.

## Related commands

- `/migrate-legacy` — workflow-state migration, invoked from Step 6 when the model changes
- `/quality-check` — the verify gate in Step 8
- `/status` — confirm the project renders correctly after upgrading
