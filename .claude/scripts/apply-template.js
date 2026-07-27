#!/usr/bin/env node

/**
 * Apply template updates (the /upgrade delivery step)
 *
 * WHY THIS IS A SCRIPT, NOT INLINE EDITS
 * --------------------------------------
 * Editing files under `.claude/` prompts for approval even in auto-accept mode
 * (by design — `.claude/` holds the agent's own instructions and guardrails). An
 * upgrade touches dozens of files across `.claude/`, `.github/`, docs, and `web/`
 * config, so doing it as individual agent edits is both prompt-heavy AND slow
 * (dozens of model round-trips). This script does the whole deterministic pass in
 * ONE auto-approved call (`Bash(node .claude/scripts/*.js*)`), so `/upgrade` stays
 * fast; the human checkpoint is the single branch-diff review before commit.
 *
 * WHAT IT DOES (all deterministic, fail-closed):
 *   - Applies template-owned MACHINERY (agents/commands/scripts/policies/docs/…).
 *   - Applies GUARDRAILS (settings.json, hooks, workflows) — reported separately so
 *     the diff review looks at them closely.
 *   - Removes RETIRED machinery — files gone from the template, inside fully
 *     template-owned dirs only (never guardrails, never your app).
 *   - Reconciles `web/` ADDITIVELY — adds template config/tooling you're missing and
 *     adds new package.json dependencies/scripts. Never overwrites an existing `web/`
 *     file (it may be yours) and never touches `web/src`, `web/e2e`, `web/public`.
 *     Existing `web/` config that changed upstream is reported for /upgrade to merge.
 *
 * SECURITY MODEL
 * --------------
 *   - PINNED DEFAULT SOURCE: the default repo (below) is a constant, rewritten to the
 *     release repo at publish. Normal /upgrade passes only --ref, so that pinned default
 *     is what's fetched. `--repo` / `--template` can point elsewhere for testing and
 *     offline runs — they are not the trust boundary (a caller who can run this script
 *     with arbitrary args already has code execution); the real guard is the allowlist.
 *   - POSITIVE ALLOWLIST: writes only the paths listed here. Your app, specs, output,
 *     and local prefs are never touched. Fail-closed.
 *   - MIXED FILES (`CLAUDE.md`, existing `web/` config) are left for /upgrade to merge
 *     with judgment — this script never overwrites them.
 *
 * Usage:
 *   node apply-template.js --ref <tag-or-branch> [--report <file>] [--repo <url>]
 *   node apply-template.js --template <dir> --project <dir> [--report <file>]   # pre-fetched (tests/offline)
 *
 * Exit codes: 0 = ran (see report); 2 = bad usage / fetch failure.
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

// The default template source. The publish pipeline rewrites this to the release repo
// for the shipped copy (see publish-template.yml's release-channel rewrite). It's a
// constant so the normal /upgrade flow (which passes only --ref) always fetches the
// official repo; --repo overrides it only for testing and mirrors.
const DEFAULT_SOURCE_REPO = 'https://github.com/stadium-software/stadium-8.git';

// Fully template-owned DIRECTORIES — safe to mirror-delete retired files from (you don't
// add your own files here). Excludes guardrails (a project may add its own hooks/workflows,
// so those are never pruned). MACHINERY_PATHS is derived from this list below, so every
// owned dir is automatically both applied AND pruned — no second list to keep in sync.
const MACHINERY_DELETE_DIRS = [
  '.claude/agents',
  '.claude/commands',
  '.claude/policies',
  '.claude/prompts',
  '.claude/shared',
  '.claude/skills',
  '.claude/templates',
  '.claude/scripts',
  '.template-docs/users',
  '.github/scripts',
];

// Loose template-owned files that sit outside a fully-owned dir. Applied (brought current)
// but never used for mirror-delete — the dir around them may hold the user's own files.
const MACHINERY_LOOSE_FILES = [
  '.claude/README.md',
  '.claude/WORKFLOWS.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/release.yml',
  'CHANGELOG.md',
];

// Template-owned machinery — pure workflow files you're not meant to edit. Applied
// (copied/overwritten); bringing them current is the point of an upgrade. Derived from the
// two lists above so MACHINERY_DELETE_DIRS ⊆ MACHINERY_PATHS holds by construction (add an
// owned dir once, in MACHINERY_DELETE_DIRS, and it's both applied and pruned).
const MACHINERY_PATHS = [...MACHINERY_DELETE_DIRS, ...MACHINERY_LOOSE_FILES];

// Template-owned files that EXECUTE, govern permissions, or drive the container
// build/deploy. Applied, but reported under their own heading so the diff review
// looks at them closely (a project may have customised its Dockerfile).
const GUARDRAIL_PATHS = [
  '.claude/settings.json',
  '.claude/hooks',
  '.github/workflows',
  'Dockerfile',
  '.dockerignore',
];

// Specific files the template has permanently RETIRED and wants gone from user
// projects on upgrade. Needed for cross-cutting files the dir-based mirror-delete
// can't reach: guardrail dirs are never pruned, and root files sit in no delete dir.
// Deleted if present — a project wouldn't own its own file at these exact paths.
// (The removed CI template-sync system left these behind in already-onboarded repos.)
const RETIRED_PATHS = ['.github/workflows/sync-template.yml', '.templatesyncignore'];

// web/ top-level entries the reconciler never walks: your app/specs/assets, build
// artefacts, and the files handled specially (package.json additively; lockfile via npm).
const WEB_SKIP_TOP = new Set([
  'src', 'e2e', 'public', 'node_modules', '.next', '.turbo', 'coverage', '.vercel',
  'package.json', 'package-lock.json',
]);

// Never copy env files except committed examples — `.env` / `.env.local` etc. hold
// secrets and are project-specific. (Defence-in-depth: a real upgrade clones the template,
// which has only tracked files, but never leak these even from a working-tree source.)
// Any `*.example` is a non-secret template (e.g. `.env.example`, `.env.production.example`);
// everything else starting with `.env` is treated as a secret and skipped.
function isEnvSecret(rel) {
  const base = path.basename(rel);
  return base.startsWith('.env') && !base.endsWith('.example');
}

const PKG_SECTIONS = ['dependencies', 'devDependencies', 'scripts'];

// Never applied/pruned even inside an allowlisted dir: dev-only test files/fixtures.
const EXCLUDE = [/\.tests?\.js$/, /(^|[\\/])__fixtures__([\\/]|$)/, /(^|[\\/])__tests__([\\/]|$)/];

function isExcluded(rel) {
  // Every EXCLUDE pattern already matches either separator, so no normalisation is needed.
  return EXCLUDE.some((re) => re.test(rel));
}

// List files under `root/rel` (recursively) as paths relative to `root`, always with
// `/` separators so tracked-set membership and the report read identically on Windows.
// This is the single fail-closed gate for files that must never propagate: dev-only test
// files/fixtures (isExcluded) and env secrets (isEnvSecret). `rel` always arrives `/`-joined.
function listFiles(root, rel) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isFile()) return isExcluded(rel) || isEnvSecret(rel) ? [] : [rel];
  const out = [];
  for (const entry of fs.readdirSync(abs)) out.push(...listFiles(root, `${rel}/${entry}`));
  return out;
}

function sameContent(a, b) {
  if (!fs.existsSync(a) || !fs.existsSync(b)) return false;
  return fs.readFileSync(a).equals(fs.readFileSync(b));
}

// Make the parent dir and copy — the shared primitive behind both apply paths.
function copyInto(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

// Read + parse a JSON file, tolerating a leading UTF-8 BOM. Windows editors and PowerShell
// `Out-File` prepend one; fs.readFileSync keeps it and JSON.parse would otherwise throw on
// an otherwise-valid package.json — aborting the whole upgrade on this platform's own files.
function readJson(file) {
  const raw = fs.readFileSync(file, 'utf8');
  return JSON.parse(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw);
}

// The template files git tracks — so we copy only real template content and skip
// gitignored junk (`.env.local`, husky's generated `.husky/_/`, `node_modules`, build
// output) when the source is a working tree. A fetched clone already contains only
// tracked files; this makes a `--template <working-dir>` source behave identically.
// Returns null if the source isn't a git repo (then we fall back to the raw walk).
function gitTracked(root) {
  try {
    // -z (NUL-delimited, unquoted) + core.quotePath=false so paths with spaces or
    // non-ASCII bytes match listFiles' real names instead of git's octal-escaped,
    // double-quoted form. A mismatch would both skip re-applying such a file AND make
    // mirrorDeleteRetired delete the user's still-current copy — silent data loss.
    const out = execFileSync('git', ['-c', 'core.quotePath=false', '-C', root, 'ls-files', '-z'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return new Set(out.split('\0').filter(Boolean));
  } catch {
    return null;
  }
}

// List template files under `rel`, restricted to tracked files when we have that set.
function templateFiles(templateRoot, rel, tracked) {
  const files = listFiles(templateRoot, rel);
  return tracked ? files.filter((f) => tracked.has(f)) : files;
}

// Copy template files under the given paths into the project (add or overwrite).
function applyPaths(templateRoot, projectRoot, paths, tracked) {
  const added = [];
  const updated = [];
  for (const rel of paths) {
    for (const file of templateFiles(templateRoot, rel, tracked)) {
      const src = path.join(templateRoot, file);
      const dest = path.join(projectRoot, file);
      const exists = fs.existsSync(dest);
      if (exists && sameContent(src, dest)) continue;
      copyInto(src, dest);
      (exists ? updated : added).push(file);
    }
  }
  return { added: added.sort(), updated: updated.sort() };
}

// Delete project files under fully template-owned dirs that the template no longer
// has (retired). Safe: these dirs hold only template files.
function mirrorDeleteRetired(templateRoot, projectRoot, dirs, tracked) {
  const removed = [];
  for (const rel of dirs) {
    const tmplSet = new Set(templateFiles(templateRoot, rel, tracked));
    for (const file of listFiles(projectRoot, rel)) {
      if (!tmplSet.has(file)) {
        fs.rmSync(path.join(projectRoot, file), { force: true });
        removed.push(file);
      }
    }
  }
  return removed.sort();
}

// Delete explicitly retired files (RETIRED_PATHS) the project still carries — the
// cross-cutting cleanup mirrorDeleteRetired can't do (guardrail dirs, root files).
function removeRetiredPaths(projectRoot, paths) {
  const removed = [];
  for (const rel of paths) {
    if (fs.existsSync(path.join(projectRoot, rel))) {
      fs.rmSync(path.join(projectRoot, rel), { force: true });
      removed.push(rel);
    }
  }
  return removed.sort();
}

// Additive package.json merge: add missing deps/scripts/engines; never remove or
// change a value the project already has. Writes only if something was added.
function mergePackageAdditions(templatePkgPath, targetPkgPath) {
  const added = { dependencies: [], devDependencies: [], scripts: [], fields: [] };
  if (!fs.existsSync(templatePkgPath) || !fs.existsSync(targetPkgPath)) {
    return { changed: false, added };
  }
  const tmpl = readJson(templatePkgPath);
  const target = readJson(targetPkgPath);
  for (const section of PKG_SECTIONS) {
    const from = tmpl[section];
    if (!from || typeof from !== 'object') continue;
    if (!target[section] || typeof target[section] !== 'object') target[section] = {};
    for (const key of Object.keys(from)) {
      if (!(key in target[section])) {
        target[section][key] = from[key];
        added[section].push(section === 'scripts' ? key : `${key}@${from[key]}`);
      }
    }
  }
  if (tmpl.engines && !target.engines) {
    target.engines = tmpl.engines;
    added.fields.push('engines');
  }
  const changed = Object.values(added).some((list) => list.length > 0);
  if (changed) fs.writeFileSync(targetPkgPath, `${JSON.stringify(target, null, 2)}\n`);
  return { changed, added };
}

// Template web/ config/tooling files (everything under web/ except the skipped
// top-level entries), for add-if-missing.
function listWebConfig(root, tracked) {
  const webAbs = path.join(root, 'web');
  if (!fs.existsSync(webAbs)) return [];
  const out = [];
  for (const entry of fs.readdirSync(webAbs)) {
    if (WEB_SKIP_TOP.has(entry)) continue;
    out.push(...templateFiles(root, `web/${entry}`, tracked));
  }
  return out;
}

// Reconcile web/ additively: add missing config/tooling; merge package.json
// additions; never overwrite an existing web/ file (report changed ones instead).
function reconcileWeb(templateRoot, projectRoot, tracked) {
  const added = [];
  const review = [];
  for (const file of listWebConfig(templateRoot, tracked)) {
    const src = path.join(templateRoot, file);
    const dest = path.join(projectRoot, file);
    if (!fs.existsSync(dest)) {
      copyInto(src, dest);
      added.push(file);
    } else if (!sameContent(src, dest)) {
      review.push(file);
    }
  }
  const pkg = mergePackageAdditions(path.join(templateRoot, 'web/package.json'), path.join(projectRoot, 'web/package.json'));
  return { added: added.sort(), review: review.sort(), pkg };
}

// Pure reconcile step — no network. This is the unit-tested core.
function applyTemplate(templateRoot, projectRoot) {
  // Fail closed: refuse to reconcile against something that isn't a template. Without this,
  // a mis-pointed --template <dir> (empty, wrong path, aborted fetch) yields an empty
  // template file set, and mirrorDeleteRetired would then delete ALL of the project's
  // machinery (nothing is "kept"). The real /upgrade always fetches a populated clone, but
  // --template (tests/offline) can be wrong. Every valid Stadium template carries `.claude/`.
  if (!fs.existsSync(path.join(templateRoot, '.claude'))) {
    throw new Error(
      `not a template: ${templateRoot} has no .claude/ — refusing to reconcile (this would delete your machinery).`,
    );
  }
  const tracked = gitTracked(templateRoot);
  const machinery = applyPaths(templateRoot, projectRoot, MACHINERY_PATHS, tracked);
  const guardrails = applyPaths(templateRoot, projectRoot, GUARDRAIL_PATHS, tracked);
  const retired = [
    ...mirrorDeleteRetired(templateRoot, projectRoot, MACHINERY_DELETE_DIRS, tracked),
    ...removeRetiredPaths(projectRoot, RETIRED_PATHS),
  ].sort();
  const web = reconcileWeb(templateRoot, projectRoot, tracked);
  return { machinery, guardrails, retired, web };
}

// Write the template-version marker at the PROJECT ROOT (a committed, shipped file —
// see template-version.json). Root, not generated-docs/, so the marker survives a fresh
// clone and a hand-done file-copy upgrade — not only a scripted /upgrade. The publish
// pipeline stamps the same file from the release tag; this keeps it current on /upgrade.
function writeVersionStamp(projectRoot, ref, isoTime) {
  const stamp = { templateRef: ref, appliedAt: isoTime, source: 'apply-template.js' };
  fs.writeFileSync(path.join(projectRoot, 'template-version.json'), `${JSON.stringify(stamp, null, 2)}\n`);
}

function fetchTemplate(repo, ref) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stadium8-template-'));
  try {
    execFileSync('git', ['clone', '--depth', '1', '--branch', ref, repo, tmp], { stdio: 'pipe' });
  } catch (err) {
    // Don't leak the empty/partial temp dir when the clone fails (bad ref, offline).
    fs.rmSync(tmp, { recursive: true, force: true });
    throw err;
  }
  return tmp;
}

function bullets(items) {
  return items.length ? items.map((i) => `- \`${i}\``).join('\n') : '_(none)_';
}

function buildReport({ machinery, guardrails, retired, web, ref }) {
  const changed = (r) => [...r.added, ...r.updated];
  const section = (label, items) => [`**${label} (${items.length}):**`, bullets(items), ''];
  const L = ['# Template update applied', ''];
  L.push(
    `Brought template machinery up to date with \`${ref}\`. Only template-owned files were`,
    'touched — your app code (`web/src`, `web/e2e`, `web/public`), specs, and output were not.',
    '',
    `## Machinery (${changed(machinery).length} applied, ${retired.length} retired)`,
    '',
    ...section('Added', machinery.added),
    ...section('Updated', machinery.updated),
    ...section('Removed / retired', retired),
    '## web/',
    '',
    ...section('Config/tooling added', web.added),
  );
  if (web.pkg.changed) {
    const a = web.pkg.added;
    L.push('**package.json additions:**');
    for (const s of ['dependencies', 'devDependencies', 'scripts', 'fields']) {
      if (a[s].length) L.push(`- ${s}: ${a[s].map((d) => `\`${d}\``).join(', ')}`);
    }
    L.push('', '_Run `(cd web && npm install)` to refresh the lockfile._', '');
  } else {
    L.push('_No package.json additions._', '');
  }
  L.push(
    ...section('Changed upstream but left untouched — /upgrade should merge if you customised them', web.review),
    '## Guardrail files — look closely in the diff',
    '',
    changed(guardrails).length
      ? 'Applied like everything else, but review carefully (they execute / govern permissions):\n\n' +
          bullets(changed(guardrails))
      : '_No guardrail changes._',
    '',
  );
  return `${L.join('\n')}\n`;
}

function parseArgs(argv) {
  const args = { ref: null, repo: DEFAULT_SOURCE_REPO, report: null, template: null, project: '.', keepClone: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--ref') args.ref = argv[++i];
    else if (a === '--repo') args.repo = argv[++i];
    else if (a === '--report') args.report = argv[++i];
    else if (a === '--template') args.template = argv[++i];
    else if (a === '--project') args.project = argv[++i];
    else if (a === '--keep-clone') args.keepClone = true;
  }
  return args;
}

function showHelp() {
  process.stdout.write(
    [
      'Apply template updates (the /upgrade delivery step)',
      '',
      'Usage:',
      '  node apply-template.js --ref <tag-or-branch> [--report <file>]',
      '  node apply-template.js --template <dir> --project <dir> [--report <file>]',
      '',
      'Applies machinery + guardrails, prunes retired machinery, and reconciles web/',
      'additively. Never touches your app (web/src|e2e|public), specs, or the mixed files',
      '(CLAUDE.md / existing web/ config), which /upgrade merges with judgment.',
      '',
    ].join('\n'),
  );
}

function main(argv, nowIso) {
  const args = parseArgs(argv);
  if (args.help) {
    showHelp();
    return 0;
  }
  let templateRoot = args.template;
  let cleanup = null;
  let keptForReuse = false;
  const ref = args.ref || 'local';
  if (!templateRoot) {
    if (!args.ref) {
      process.stderr.write('Error: pass --ref <tag> (to fetch) or --template <dir> (pre-fetched).\n');
      return 2;
    }
    try {
      templateRoot = fetchTemplate(args.repo, args.ref);
      cleanup = templateRoot;
    } catch (err) {
      process.stderr.write(
        `Error: could not fetch the template (${args.repo} @ ${args.ref}).\n` +
          'Check your network and that the ref exists, then retry.\n' +
          `Details: ${err.message}\n`,
      );
      return 2;
    }
  }
  try {
    if (!fs.existsSync(templateRoot) || !fs.existsSync(args.project)) {
      process.stderr.write(`Error: template (${templateRoot}) or project (${args.project}) not found.\n`);
      return 2;
    }
    const result = applyTemplate(templateRoot, args.project);
    if (args.ref) writeVersionStamp(args.project, ref, nowIso);
    const report = buildReport({ ...result, ref });
    if (args.report) {
      fs.mkdirSync(path.dirname(path.resolve(args.report)), { recursive: true });
      fs.writeFileSync(args.report, report);
      process.stdout.write(`Report written to ${args.report}\n`);
    } else {
      process.stdout.write(report);
    }
    // Let /upgrade reuse the fetched clone for its diffs instead of re-cloning.
    if (cleanup && args.keepClone) {
      process.stderr.write(`TEMPLATE_DIR=${templateRoot}\n`);
      keptForReuse = true;
    }
    return 0;
  } catch (err) {
    // Fail closed: any fs/parse error (e.g. a malformed web/package.json) reports the
    // cause and exits 2 rather than throwing a raw stack trace. Some files may already
    // be applied — /upgrade runs on a throwaway branch, so the diff review catches that.
    process.stderr.write(
      `Error: the update did not complete (${err.message}).\n` +
        'Some files may have been partially applied — review the branch diff and discard\n' +
        'it if needed, then fix the cause and re-run.\n',
    );
    return 2;
  } finally {
    // Remove the fetched clone unless we successfully handed its path to /upgrade for
    // reuse — so a failure on the --keep-clone path doesn't orphan the temp dir.
    if (cleanup && !keptForReuse) fs.rmSync(cleanup, { recursive: true, force: true });
  }
}

if (require.main === module) {
  process.exit(main(process.argv.slice(2), new Date().toISOString()));
}

module.exports = {
  MACHINERY_PATHS,
  MACHINERY_DELETE_DIRS,
  GUARDRAIL_PATHS,
  RETIRED_PATHS,
  WEB_SKIP_TOP,
  EXCLUDE,
  isExcluded,
  isEnvSecret,
  listFiles,
  gitTracked,
  applyPaths,
  mirrorDeleteRetired,
  removeRetiredPaths,
  mergePackageAdditions,
  reconcileWeb,
  applyTemplate,
  writeVersionStamp,
  buildReport,
  parseArgs,
};
