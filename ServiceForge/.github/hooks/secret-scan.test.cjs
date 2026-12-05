'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const hookPath = path.join(__dirname, 'secret-scan.cjs');

function runHook(event) {
  const result = spawnSync(process.execPath, [hookPath], {
    encoding: 'utf8',
    input: JSON.stringify(event)
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function syntheticGitHubToken() {
  return `ghp_${'A'.repeat(36)}`;
}

test('denies a proposed file containing a known token pattern without echoing it', () => {
  const token = syntheticGitHubToken();
  const output = runHook({
    toolName: 'create',
    toolArgs: { filePath: 'src/config.ts', content: `const token = "${token}";` }
  });

  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /Potential GitHub token detected/);
  assert.equal(JSON.stringify(output).includes(token), false);
});

test('denies a credential-like assignment without echoing its value', () => {
  const value = ['credential', 'value', '0123456789'].join('-');
  const output = runHook({
    toolName: 'edit',
    toolArgs: { filePath: 'src/config.ts', newText: `const password = "${value}";` }
  });

  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /credential-like assignment/);
  assert.equal(JSON.stringify(output).includes(value), false);
});

test('blocks a temporary file write containing a fake API key before the file exists', () => {
  const filePath = path.join(
    os.tmpdir(),
    `secret-scan-blocked-${process.pid}-${Date.now()}.tmp`
  );
  const fakeApiKey = `local${'A'.repeat(24)}`;
  assert.equal(fs.existsSync(filePath), false);

  const output = runHook({
    toolName: 'write_file',
    toolArgs: { path: filePath, content: `api_key = "${fakeApiKey}"` }
  });

  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /credential-like assignment/);
  assert.equal(JSON.stringify(output).includes(fakeApiKey), false);
  assert.equal(fs.existsSync(filePath), false);
});

test('allows clean file content that reads a secret from the environment', () => {
  const output = runHook({
    toolName: 'write_file',
    toolArgs: { path: 'src/config.ts', content: 'const token = process.env.API_TOKEN;' }
  });

  assert.deepEqual(output, {});
});

test('allows a patch that removes an existing token and adds an environment reference', () => {
  const token = syntheticGitHubToken();
  const output = runHook({
    toolName: 'apply_patch',
    toolArgs: { patch: `-const token = "${token}";\n+const token = process.env.API_TOKEN;` }
  });

  assert.deepEqual(output, {});
});

test('denies a shell file write that references a secret-bearing environment variable', () => {
  const output = runHook({
    toolName: 'powershell',
    toolArgs: { command: '$env:API_TOKEN | Set-Content .env' }
  });

  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /secret-bearing environment variables/);
});

test('does not interfere with non-write tool calls', () => {
  const output = runHook({
    toolName: 'view',
    toolArgs: { path: 'src/app.ts' }
  });

  assert.deepEqual(output, {});
});
