#!/usr/bin/env node
/**
 * Tests for apply-template.js
 *
 * Pins the safety contract of the /upgrade delivery step:
 *   - machinery AND guardrails are applied (guardrails reported separately);
 *   - retired machinery is pruned, but only inside fully template-owned dirs;
 *   - web/ is reconciled ADDITIVELY (add-missing + additive package.json), never
 *     overwriting an existing web/ file and never touching web/src|e2e|public;
 *   - the mixed files (CLAUDE.md) and off-allowlist paths are never touched;
 *   - dev-only test files/fixtures are excluded.
 *
 * No test framework — Node's built-in runner:
 *   node --test .claude/scripts/apply-template.tests.js
 */

const { test, describe, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { execFileSync } = require('node:child_process');
const {
  applyPaths,
  mirrorDeleteRetired,
  removeRetiredPaths,
  mergePackageAdditions,
  reconcileWeb,
  applyTemplate,
  MACHINERY_PATHS,
  MACHINERY_DELETE_DIRS,
  GUARDRAIL_PATHS,
  RETIRED_PATHS,
  isExcluded,
  isEnvSecret,
  buildReport,
  writeVersionStamp,
} = require('./apply-template.js');

const createdTmpDirs = [];
const tmp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apply-tmpl-test-'));
  createdTmpDirs.push(dir);
  return dir;
};
after(() => {
  for (const dir of createdTmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});
function write(root, rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}
function writePkg(root, rel, obj) {
  write(root, rel, `${JSON.stringify(obj, null, 2)}\n`);
}
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (root, rel) => fs.existsSync(path.join(root, rel));

describe('applyPaths (machinery / guardrails)', () => {
  test('adds missing, overwrites existing, skips identical', () => {
    const t = tmp(), p = tmp();
    write(t, '.claude/commands/upgrade.md', 'cmd\n');
    write(t, '.claude/agents/dev.md', 'v2\n');
    write(p, '.claude/agents/dev.md', 'v1\n');
    write(t, 'CHANGELOG.md', 'same\n');
    write(p, 'CHANGELOG.md', 'same\n');

    const res = applyPaths(t, p, MACHINERY_PATHS);
    assert.deepStrictEqual(res.added, ['.claude/commands/upgrade.md']);
    assert.deepStrictEqual(res.updated, ['.claude/agents/dev.md']);
    assert.strictEqual(read(p, '.claude/agents/dev.md'), 'v2\n');
  });

  test('excludes dev-only test files and fixtures', () => {
    const t = tmp(), p = tmp();
    write(t, '.claude/scripts/real.js', 'ok\n');
    write(t, '.claude/scripts/real.tests.js', 'test\n');
    write(t, '.claude/scripts/__fixtures__/x.json', '{}\n');
    const res = applyPaths(t, p, MACHINERY_PATHS);
    assert.deepStrictEqual(res.added, ['.claude/scripts/real.js']);
    assert.ok(!exists(p, '.claude/scripts/real.tests.js'));
  });
});

describe('mirrorDeleteRetired', () => {
  test('deletes a project file the template no longer has (retired)', () => {
    const t = tmp(), p = tmp();
    write(t, '.claude/agents/dev.md', 'kept\n');
    write(p, '.claude/agents/dev.md', 'kept\n');
    write(p, '.claude/agents/retired-agent.md', 'gone in template\n');

    const removed = mirrorDeleteRetired(t, p, MACHINERY_DELETE_DIRS);
    assert.deepStrictEqual(removed, ['.claude/agents/retired-agent.md']);
    assert.ok(!exists(p, '.claude/agents/retired-agent.md'));
    assert.ok(exists(p, '.claude/agents/dev.md'), 'still-present file kept');
  });

  test('never prunes guardrail dirs (a project may add its own hooks/workflows)', () => {
    const t = tmp(), p = tmp();
    // hooks/ is NOT in MACHINERY_DELETE_DIRS
    write(p, '.claude/hooks/my-custom-hook.js', 'mine\n');
    write(p, '.github/workflows/my-deploy.yml', 'mine\n');
    mirrorDeleteRetired(t, p, MACHINERY_DELETE_DIRS);
    assert.ok(exists(p, '.claude/hooks/my-custom-hook.js'), 'custom hook preserved');
    assert.ok(exists(p, '.github/workflows/my-deploy.yml'), 'custom workflow preserved');
  });
});

describe('mergePackageAdditions', () => {
  test('adds missing deps/scripts/engines; reports them', () => {
    const t = tmp(), p = tmp();
    writePkg(t, 'web/package.json', {
      dependencies: { zod: '^3.25.23', react: '^19.0.0' },
      devDependencies: { '@axe-core/playwright': '^4.11.3' },
      scripts: { 'typecheck:src': 'tsc', test: 'vitest run' },
      engines: { node: '>=22' },
    });
    writePkg(p, 'web/package.json', {
      dependencies: { react: '^19.0.0' },
      scripts: { test: 'vitest run' },
    });
    const res = mergePackageAdditions(path.join(t, 'web/package.json'), path.join(p, 'web/package.json'));
    const out = JSON.parse(read(p, 'web/package.json'));
    assert.strictEqual(res.changed, true);
    assert.deepStrictEqual(res.added.dependencies, ['zod@^3.25.23']);
    assert.deepStrictEqual(res.added.devDependencies, ['@axe-core/playwright@^4.11.3']);
    assert.deepStrictEqual(res.added.scripts, ['typecheck:src']);
    assert.deepStrictEqual(res.added.fields, ['engines']);
    assert.strictEqual(out.dependencies.zod, '^3.25.23');
  });

  test('NEVER removes a dropped dep or changes a pinned version', () => {
    const t = tmp(), p = tmp();
    writePkg(t, 'web/package.json', { dependencies: { react: '^19.2.0' }, devDependencies: {} });
    writePkg(p, 'web/package.json', {
      dependencies: { react: '^19.0.0' },
      devDependencies: { 'vitest-axe': '^0.1.0' },
    });
    const res = mergePackageAdditions(path.join(t, 'web/package.json'), path.join(p, 'web/package.json'));
    const out = JSON.parse(read(p, 'web/package.json'));
    assert.strictEqual(out.dependencies.react, '^19.0.0', 'pinned version untouched');
    assert.strictEqual(out.devDependencies['vitest-axe'], '^0.1.0', 'dropped dep kept');
    assert.strictEqual(res.changed, false);
  });

  test('engines: adds when the project has none; preserves the project value when present', () => {
    const t = tmp(), p = tmp();
    writePkg(t, 'web/package.json', { engines: { node: '>=22' } });
    writePkg(p, 'web/package.json', { engines: { node: '>=20' } });
    const res = mergePackageAdditions(path.join(t, 'web/package.json'), path.join(p, 'web/package.json'));
    const out = JSON.parse(read(p, 'web/package.json'));
    assert.strictEqual(out.engines.node, '>=20', 'existing engines never overwritten');
    assert.deepStrictEqual(res.added.fields, [], 'engines not reported as added when present');
    assert.strictEqual(res.changed, false, 'no write when nothing was added');
  });

  test('tolerates a leading UTF-8 BOM in package.json instead of aborting', () => {
    const t = tmp(), p = tmp();
    const bom = String.fromCharCode(0xfeff);
    write(t, 'web/package.json', `${bom}${JSON.stringify({ dependencies: { zod: '^3' } }, null, 2)}\n`);
    write(p, 'web/package.json', `${bom}${JSON.stringify({ dependencies: {} }, null, 2)}\n`);
    const res = mergePackageAdditions(path.join(t, 'web/package.json'), path.join(p, 'web/package.json'));
    assert.deepStrictEqual(res.added.dependencies, ['zod@^3'], 'merge runs despite the BOM');
    assert.strictEqual(JSON.parse(read(p, 'web/package.json')).dependencies.zod, '^3');
  });
});

describe('reconcileWeb', () => {
  test('adds missing web config; never overwrites existing (reports it); never touches app', () => {
    const t = tmp(), p = tmp();
    write(t, 'web/playwright.config.ts', 'export default {};\n'); // missing in project → add
    write(t, 'web/next.config.ts', 'export default { TEMPLATE: true };\n'); // exists+differs → review
    write(p, 'web/next.config.ts', 'export default { MY_REWRITES: true };\n');
    write(t, 'web/src/app/page.tsx', 'TEMPLATE STARTER\n'); // app → never
    write(t, 'web/e2e/x.spec.ts', 'spec\n'); // specs → never
    write(t, 'web/public/logo.svg', '<svg/>\n'); // assets → never
    writePkg(t, 'web/package.json', { dependencies: { zod: '^3' } });
    writePkg(p, 'web/package.json', { dependencies: {} });

    const res = reconcileWeb(t, p);

    assert.deepStrictEqual(res.added, ['web/playwright.config.ts']);
    assert.deepStrictEqual(res.review, ['web/next.config.ts']);
    assert.strictEqual(read(p, 'web/next.config.ts'), 'export default { MY_REWRITES: true };\n', 'customised config preserved');
    assert.ok(!exists(p, 'web/src/app/page.tsx'), 'app never written');
    assert.ok(!exists(p, 'web/e2e/x.spec.ts'), 'specs never written');
    assert.ok(!exists(p, 'web/public/logo.svg'), 'assets never written');
    assert.deepStrictEqual(res.pkg.added.dependencies, ['zod@^3']);
  });

  test('never copies env secrets — only .env.example', () => {
    const t = tmp(), p = tmp();
    write(t, 'web/.env.example', 'API_URL=\n');
    write(t, 'web/.env.local', 'SECRET=shhh\n');
    write(t, 'web/.env', 'SECRET=shhh\n');
    const res = reconcileWeb(t, p);
    assert.ok(res.added.includes('web/.env.example'), '.env.example added');
    assert.ok(!res.added.includes('web/.env.local'), '.env.local never copied');
    assert.ok(!exists(p, 'web/.env.local'), '.env.local not written');
    assert.ok(!exists(p, 'web/.env'), '.env not written');
  });
});

describe('applyTemplate (integration)', () => {
  test('applies machinery + guardrails + web, prunes retired, leaves mixed/app alone', () => {
    const t = tmp(), p = tmp();
    write(t, '.claude/commands/upgrade.md', 'cmd\n'); // machinery add
    write(t, '.claude/settings.json', '{"v":2}\n'); // guardrail
    write(p, '.claude/settings.json', '{"v":1}\n');
    write(p, '.claude/agents/retired.md', 'gone\n'); // retired (not in template)
    write(t, 'web/vitest.config.ts', 'cfg\n'); // web add
    write(t, 'CLAUDE.md', 'TEMPLATE\n'); // mixed → never
    writePkg(t, 'web/package.json', { dependencies: { zod: '^3' } });
    writePkg(p, 'web/package.json', { dependencies: {} });

    const r = applyTemplate(t, p);

    assert.deepStrictEqual(r.machinery.added, ['.claude/commands/upgrade.md']);
    assert.deepStrictEqual(r.guardrails.updated, ['.claude/settings.json']);
    assert.deepStrictEqual(r.retired, ['.claude/agents/retired.md']);
    assert.deepStrictEqual(r.web.added, ['web/vitest.config.ts']);
    assert.strictEqual(read(p, '.claude/settings.json'), '{"v":2}\n', 'guardrail applied');
    assert.ok(!exists(p, '.claude/agents/retired.md'), 'retired pruned');
    assert.ok(!exists(p, 'CLAUDE.md'), 'mixed CLAUDE.md never written by applier');
    assert.strictEqual(read(p, 'web/package.json').includes('zod'), true, 'package.json additively merged');
  });

  test('fails closed on a non-template root instead of mass-deleting the project machinery', () => {
    const t = tmp(), p = tmp(); // t exists but has no .claude/ (empty / wrong path)
    write(p, '.claude/agents/dev.md', 'mine\n');
    write(p, '.claude/commands/build.md', 'mine\n');
    write(p, '.template-docs/users/guide.md', 'mine\n');

    assert.throws(() => applyTemplate(t, p), /not a template/);
    assert.ok(exists(p, '.claude/agents/dev.md'), 'machinery untouched');
    assert.ok(exists(p, '.claude/commands/build.md'), 'machinery untouched');
    assert.ok(exists(p, '.template-docs/users/guide.md'), 'machinery untouched');
  });
});

describe('isExcluded / writeVersionStamp', () => {
  test('isExcluded matches test files + fixtures only', () => {
    assert.ok(isExcluded('.claude/scripts/foo.tests.js'));
    assert.ok(isExcluded('.claude/scripts/__fixtures__/x.json'));
    assert.ok(!isExcluded('.claude/commands/upgrade.md'));
  });
  test('writeVersionStamp records ref + time', () => {
    const p = tmp();
    writeVersionStamp(p, 'v1.2.0', '2026-07-10T00:00:00.000Z');
    const s = JSON.parse(read(p, 'template-version.json'));
    assert.strictEqual(s.templateRef, 'v1.2.0');
    assert.strictEqual(s.appliedAt, '2026-07-10T00:00:00.000Z');
  });
});

describe('isEnvSecret', () => {
  test('allows any *.example; blocks real .env files', () => {
    assert.strictEqual(isEnvSecret('web/.env.example'), false);
    assert.strictEqual(isEnvSecret('web/.env.production.example'), false, 'future example variants ship');
    assert.strictEqual(isEnvSecret('web/.env'), true);
    assert.strictEqual(isEnvSecret('web/.env.local'), true);
    assert.strictEqual(isEnvSecret('web/.env.production'), true);
    assert.strictEqual(isEnvSecret('web/next.config.ts'), false);
  });
});

describe('allowlist invariants', () => {
  test('MACHINERY_DELETE_DIRS is a subset of MACHINERY_PATHS (never mirror-delete a non-owned dir)', () => {
    for (const dir of MACHINERY_DELETE_DIRS) {
      assert.ok(MACHINERY_PATHS.includes(dir), `${dir} must also be listed in MACHINERY_PATHS`);
    }
  });
});

describe('removeRetiredPaths (retired cross-cutting files)', () => {
  test('deletes retired files if present; reports them; leaves others; no-op when absent', () => {
    const p = tmp();
    write(p, '.github/workflows/sync-template.yml', 'old sync\n');
    write(p, '.templatesyncignore', 'old\n');
    write(p, '.github/workflows/quality-gates.yml', 'keep\n');

    const removed = removeRetiredPaths(p, RETIRED_PATHS);
    assert.deepStrictEqual(removed, ['.github/workflows/sync-template.yml', '.templatesyncignore']);
    assert.ok(!exists(p, '.github/workflows/sync-template.yml'), 'retired sync workflow deleted');
    assert.ok(!exists(p, '.templatesyncignore'), 'retired ignore file deleted');
    assert.ok(exists(p, '.github/workflows/quality-gates.yml'), 'unrelated workflow untouched');

    assert.deepStrictEqual(removeRetiredPaths(tmp(), RETIRED_PATHS), [], 'no-op when nothing retired');
  });
});

describe('buildReport (the human-checkpoint artifact)', () => {
  test('renders ref, sections, retired files, pkg additions, and the guardrail heading', () => {
    const report = buildReport({
      ref: 'v1.2.3',
      machinery: { added: ['.claude/commands/new.md'], updated: ['.claude/agents/dev.md'] },
      guardrails: { added: ['.claude/settings.json'], updated: [] },
      retired: ['.github/workflows/sync-template.yml'],
      web: {
        added: ['web/vitest.config.ts'],
        review: ['web/next.config.ts'],
        pkg: { changed: true, added: { dependencies: ['zod@^3'], devDependencies: [], scripts: [], fields: ['engines'] } },
      },
    });
    assert.match(report, /Brought template machinery up to date with `v1\.2\.3`/);
    assert.match(report, /\.claude\/commands\/new\.md/);
    assert.match(report, /sync-template\.yml/, 'retired file listed');
    assert.match(report, /dependencies: `zod@\^3`/, 'package.json additions listed');
    assert.match(report, /Guardrail files/, 'guardrail heading present');
    assert.match(report, /\.claude\/settings\.json/, 'guardrail file listed');
  });
});

describe('applyTemplate (tracked filter, real git repo)', () => {
  const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { stdio: 'ignore' });

  test('applies only git-tracked template files; skips untracked; handles non-ASCII names', () => {
    const t = tmp(), p = tmp();
    git(t, 'init', '-q');
    git(t, 'config', 'user.email', 'test@example.com');
    git(t, 'config', 'user.name', 'Test');
    git(t, 'config', 'commit.gpgsign', 'false');

    write(t, '.claude/agents/dev.md', 'tracked\n');
    write(t, '.claude/agents/文档.md', 'cjk\n'); // >0x80 → git ls-files octal-quotes it without -z
    write(t, '.claude/agents/untracked.md', 'never committed\n');
    git(t, 'add', '.claude/agents/dev.md', '.claude/agents/文档.md');
    git(t, 'commit', '-qm', 'init');

    const r = applyTemplate(t, p);

    assert.ok(exists(p, '.claude/agents/dev.md'), 'tracked file applied');
    assert.ok(exists(p, '.claude/agents/文档.md'), 'non-ASCII tracked file applied (ls-files -z / quotePath)');
    assert.ok(!exists(p, '.claude/agents/untracked.md'), 'untracked template file not applied');
    assert.ok(r.machinery.added.includes('.claude/agents/文档.md'), 'non-ASCII file reported as added');
  });
});
