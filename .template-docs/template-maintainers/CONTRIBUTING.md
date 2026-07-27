# Contributing to This Template

This guide is for maintainers of the template repository itself.

For detailed template architecture and maintenance workflows, see [Template Development Guide](TEMPLATE_DEVELOPMENT.md).

## Version Strategy

The template uses [Semantic Versioning](https://semver.org/):

- **MAJOR** (1.0.0): Breaking changes to template structure or patterns
- **MINOR** (0.1.0): New features, components, or workflows
- **PATCH** (0.0.1): Bug fixes, documentation updates, dependency bumps

## Creating a Release

Releases are cut with the **`/release`** command in Claude Code (dev repo only). Make sure
the `## [Unreleased]` notes in [CHANGELOG.md](../../CHANGELOG.md) are complete and pushed to
`main`, then run:

```
/release <version>      # e.g. /release 1.1.0
```

It runs the whole sequence in the correct order, confirming once before anything leaves
your machine:

1. Rolls `[Unreleased]` → `## [X.Y.Z] - YYYY-MM-DD`, stamps
   [template-version.json](../../template-version.json) with `vX.Y.Z`, commits both to `main`, and pushes.
2. **Syncs the workflow files** into your local `Digiata/Stadium-Builder` clone and pushes them —
   the step the publish pipeline can't do (the App has no `workflows` permission) — *before*
   the tag, so the release never ships stale CI.
3. Creates the GitHub Release (`vX.Y.Z`, auto-generated notes), triggering
   [publish-template.yml](../../.github/workflows/publish-template.yml).

Release notes auto-categorize PRs by label (configured in [.github/release.yml](../../.github/release.yml)) — see the table below. `/release` reads your local release-clone path from Claude's memory (per-machine, never committed); the first run asks for it and saves it.

### Why the workflow sync is separate

The publish pipeline does **not** push `.github/workflows/` to the release repo — the
publishing GitHub App lacks the `workflows` permission, so GitHub rejects those files.
`/release` pushes them from your local clone using your own credentials, before the release
is tagged. The pipeline then **fails** if the release repo's user-facing workflows don't
match the template (the "Verify release-repo workflows are current" gate), so a forgotten
sync is caught rather than silently shipped. Dev-only workflows (`publish-template.yml`,
`template-tests.yml`, `docker-build.yml`) never ship — they're listed in
[.release-ignore](../../.release-ignore).

### Doing it by hand

If you can't use `/release`, replicate its order: roll the CHANGELOG + version marker and
push to `main`; copy the changed user-facing workflow files into the release clone and push
them; then create the GitHub Release. **Never skip the workflow copy** — the publish drift
gate will fail the release if you do. (The applier's source repo in `apply-template.js` is
retargeted to the release repo automatically by the publish pipeline — no manual step.)

## PR Labels for Release Notes

Use these labels on PRs for proper categorization:

| Label | Release Category |
|-------|------------------|
| `breaking` | Breaking Changes |
| `enhancement`, `feature` | Features |
| `bug`, `fix` | Bug Fixes |
| `security` | Security |
| `documentation`, `docs` | Documentation |
| `testing`, `test` | Testing |
| `chore`, `maintenance` | Maintenance |
| `ignore-for-release` | Excluded from notes |

## How Consumers Upgrade

Derived projects update by running **`/upgrade`** in Claude Code (there is no CI sync). It invokes [`.claude/scripts/apply-template.js`](../../.claude/scripts/apply-template.js), which:

- Applies an explicit allowlist of template-owned paths (`.claude/` machinery, `.template-docs/users/`, `.github/scripts`, `CHANGELOG.md`) — auto-approved, so no per-file prompts.
- Applies guardrail files (`settings.json`, hooks, `.github/workflows/`) too, but reports them under their own heading so `/upgrade` gives them close attention and surfaces them in its summary.
- Merges the mixed files (`CLAUDE.md`, `web/package.json`) with judgment — additions only, never removing the user's content.

**What updates automatically:** the allowlisted machinery above.

**What the user approves:** a single plain yes/no to apply the finished upgrade. `/upgrade` commits the work and merges it to `main` for them — they don't read a diff or run git. Everything stays on a `chore/upgrade-<tag>` branch until that approval, and guardrail changes and mixed-file merges are called out in the summary.

When you add a new template-owned path, add it to the allowlist in `apply-template.js`: `MACHINERY_PATHS` for auto-applied machinery (and `MACHINERY_DELETE_DIRS` too, if it's a directory whose retired files should be pruned), or `GUARDRAIL_PATHS` for files that execute or govern permissions.

## Related Files

- [CHANGELOG.md](../../CHANGELOG.md) - Version history
- [.github/release.yml](../../.github/release.yml) - Release notes configuration
- [.claude/commands/release.md](../../.claude/commands/release.md) - The `/release` command maintainers run (dev repo only, `.release-ignore`'d)
- [template-version.json](../../template-version.json) - Committed version marker (ships in every release; stamped by the pipeline, updated by the applier)
- [.claude/commands/upgrade.md](../../.claude/commands/upgrade.md) - The `/upgrade` command consumers run
- [.claude/scripts/apply-template.js](../../.claude/scripts/apply-template.js) - Applier the upgrade uses (allowlist of template-owned paths)
- [.github/workflows/publish-template.yml](../../.github/workflows/publish-template.yml) - Publish workflow (dev → release repo)
- [.release-ignore](../../.release-ignore) - Files excluded from publish
- [TEMPLATE_DEVELOPMENT.md](TEMPLATE_DEVELOPMENT.md) - Detailed maintainer guide
