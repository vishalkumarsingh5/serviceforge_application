'use strict';

const fs = require('node:fs');

const WRITE_TOOL_NAMES = new Set([
  'apply_patch',
  'create',
  'create_file',
  'edit',
  'edit_file',
  'multi_edit',
  'patch_file',
  'replace_file',
  'write',
  'write_file',
  'writefile'
]);

const FILE_PATH_KEYS = new Set(['file', 'filename', 'filepath', 'file_path', 'path', 'uri']);
const OLD_CONTENT_KEYS = new Set([
  'before',
  'old',
  'old_string',
  'old_text',
  'oldstring',
  'oldtext',
  'previous',
  'previous_text'
]);

const SECRET_PATTERNS = [
  {
    label: 'private-key material',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/
  },
  { label: 'AWS access key', regex: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/ },
  {
    label: 'GitHub token',
    regex: /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{50,255})\b/
  },
  { label: 'GitLab token', regex: /\bglpat-[A-Za-z0-9_-]{20,}\b/ },
  { label: 'Slack token', regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { label: 'Google API key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { label: 'Stripe secret key', regex: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}\b/ },
  { label: 'OpenAI API key', regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/ },
  { label: 'npm token', regex: /\bnpm_[A-Za-z0-9]{36}\b/ },
  {
    label: 'JWT credential',
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/
  },
  {
    label: 'embedded database credential',
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^:\s/@]+:[^@\s/]{8,}@/i
  },
  { label: 'bearer token', regex: /\bBearer\s+[A-Za-z0-9._~+/-]{20,}/i }
];

const ASSIGNMENT_PATTERN =
  /\b(?:access[_-]?key|access[_-]?token|api[_-]?key|auth[_-]?token|client[_-]?secret|credential|password|passwd|private[_-]?key|secret(?:[_-]?access[_-]?key)?|token)\b\s*[:=]\s*(['"]?)([A-Za-z0-9+/_=.-]{12,})\1/gi;

const PLACEHOLDER_PATTERN =
  /(?:^|[-_])(?:example|sample|placeholder|changeme|change-me|dummy|fake|redacted|replace[-_ ]?me|your)(?:$|[-_])|^x{3,}$/i;

const SECRET_ENV_REFERENCE_PATTERN =
  /(?:\$env:[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE_KEY)[A-Z0-9_]*|\$\{?[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|API_KEY|PRIVATE_KEY)[A-Z0-9_]*\}?)/i;

const SHELL_TOOL_NAMES = new Set(['bash', 'powershell', 'run_in_terminal', 'shell', 'terminal']);
const SHELL_WRITE_PATTERNS = [
  /(?:^|\s)>{1,2}\s*[^=]/m,
  /\b(?:add-content|clear-content|copy-item|move-item|new-item|out-file|set-content|tee-object)\b/i,
  /\b(?:writefile|writefilesync|createwritestream|writetext|writebytes)\s*\(/i,
  /\bopen\s*\([^)]*,\s*['"][wa]/i,
  /\bgit\s+apply\b/i
];

function emit(output) {
  process.stdout.write(`${JSON.stringify(output)}\n`);
}

function parseArgs(args) {
  if (typeof args !== 'string') {
    return args;
  }
  try {
    return JSON.parse(args);
  } catch {
    return args;
  }
}

function getPatchContent(patch) {
  const lines = patch.split(/\r?\n/);
  const isPatch = lines.some(line =>
    /^(?:\+\+\+|---|@@|\*\*\* (?:Begin|End|Update|Add|Delete) File:|[+-])/.test(line)
  );
  if (!isPatch) {
    return [patch];
  }

  return lines
    .filter(line => !line.startsWith('-') && !line.startsWith('+++'))
    .map(line => line.startsWith('+') || line.startsWith(' ') ? line.slice(1) : line);
}

function collectCandidateText(value, key, output) {
  if (typeof value === 'string') {
    const normalizedKey = String(key || '').replace(/[-\s]/g, '_').toLowerCase();
    if (OLD_CONTENT_KEYS.has(normalizedKey)) {
      return;
    }

    if (normalizedKey === 'patch' || normalizedKey === 'diff') {
      output.push(...getPatchContent(value));
    } else {
      output.push(value);
    }
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectCandidateText(item, key, output);
    }
    return;
  }

  if (value && typeof value === 'object') {
    for (const [childKey, childValue] of Object.entries(value)) {
      collectCandidateText(childValue, childKey, output);
    }
  }
}

function isEnvironmentReference(value) {
  return /^(?:process\.env\.|env\.|os\.environ|System\.getenv|getenv\s*\(|\$\{?[A-Z_][A-Z0-9_]*\}?)/i
    .test(value);
}

function findSecret(text) {
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(text)) {
      return pattern.label;
    }
  }

  ASSIGNMENT_PATTERN.lastIndex = 0;
  let match;
  while ((match = ASSIGNMENT_PATTERN.exec(text)) !== null) {
    const value = match[2];
    if (PLACEHOLDER_PATTERN.test(value) || isEnvironmentReference(value)) {
      continue;
    }
    return 'credential-like assignment';
  }
  return null;
}

function hasFileTarget(value) {
  if (Array.isArray(value)) {
    return value.some(item => hasFileTarget(item));
  }
  if (!value || typeof value !== 'object') {
    return false;
  }
  for (const [key, childValue] of Object.entries(value)) {
    const normalizedKey = key.replace(/[-\s]/g, '_').toLowerCase();
    if (FILE_PATH_KEYS.has(normalizedKey) && typeof childValue === 'string') {
      return true;
    }
    if (hasFileTarget(childValue)) {
      return true;
    }
  }
  return false;
}

function isFileWrite(toolName, args) {
  const normalizedName = toolName.toLowerCase();
  if (WRITE_TOOL_NAMES.has(normalizedName)) {
    return true;
  }
  return /(?:create|edit|patch|replace|save|write)/i.test(normalizedName)
    && hasFileTarget(args);
}

function collectAllText(args) {
  const result = [];
  collectCandidateText(args, '', result);
  return result;
}

function isShellWrite(toolName, args) {
  if (!SHELL_TOOL_NAMES.has(toolName.toLowerCase())) {
    return false;
  }
  return collectAllText(args).some(text => SHELL_WRITE_PATTERNS.some(pattern => pattern.test(text)));
}

function deny(reason) {
  return { permissionDecision: 'deny', permissionDecisionReason: reason };
}

function inspectEvent(event) {
  const toolName = event.toolName || event.tool_name;
  const args = parseArgs(
    Object.prototype.hasOwnProperty.call(event, 'toolArgs') ? event.toolArgs : event.tool_input
  );
  if (typeof toolName !== 'string') {
    return deny('Secret scanning could not identify this tool call.');
  }

  const shellWrite = isShellWrite(toolName, args);
  if (!isFileWrite(toolName, args) && !shellWrite) {
    return {};
  }

  const candidateText = collectAllText(args);
  if (candidateText.length === 0) {
    return deny('Secret scanning could not inspect the proposed file content.');
  }

  for (const text of candidateText) {
    if (shellWrite && SECRET_ENV_REFERENCE_PATTERN.test(text)) {
      return deny('Do not write secret-bearing environment variables to files.');
    }
    const finding = findSecret(text);
    if (finding) {
      return deny(
        `Potential ${finding} detected in proposed file content. Remove it or use an environment-backed secret reference; the value was not logged.`
      );
    }
  }
  return {};
}

try {
  const input = fs.readFileSync(0, 'utf8');
  emit(inspectEvent(JSON.parse(input)));
} catch {
  emit(deny('Secret scanning failed; the tool call was blocked.'));
}
