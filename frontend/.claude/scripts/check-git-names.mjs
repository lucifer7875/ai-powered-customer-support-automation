#!/usr/bin/env node
// Usage (from the git root): node frontend/.claude/scripts/check-git-names.mjs branch | commit <message file>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fail = (what, value, pattern) => {
  console.error(`${what} "${value}" does not match the configured pattern: ${pattern}`);
  process.exit(1);
};
const [mode, msgFile] = process.argv.slice(2);
let cfg;
try {
  cfg = JSON.parse(
    // Config sits next to this script (frontend/.claude/), not at the git root.
    readFileSync(new URL('../review-config.json', import.meta.url), 'utf8'),
  );
} catch {
  console.warn('check-git-names: config unreadable, check skipped');
  process.exit(0);
}

if (mode === 'branch' && cfg.branchPattern) {
  let branch = '';
  try {
    branch = git('symbolic-ref', '--short', '-q', 'HEAD');
  } catch {
    // detached HEAD
  }
  if (!branch || (cfg.exemptBranches ?? []).includes(branch)) process.exit(0);
  const types = (cfg.branchTypes ?? []).map(esc).join('|');
  const parts = {
    '{ticket}': `(?:${cfg.ticketPattern ?? ''})`,
    '{slug}': '[a-z0-9]+(?:-[a-z0-9]+)*',
    '{type}': `(?:${types})`,
  };
  const matches = cfg.branchPattern.split('|').some((alt) =>
    new RegExp(
      '^' +
        alt
          .split(/(\{ticket\}|\{slug\}|\{type\})/)
          .map((p) => parts[p] ?? esc(p))
          .join('') +
        '$',
    ).test(branch),
  );
  if (!matches) fail('Branch', branch, cfg.branchPattern);
}

if (mode === 'commit' && cfg.ticketPattern) {
  const header =
    readFileSync(msgFile, 'utf8')
      .replace(/\r/g, '')
      .split('\n')
      .find((l) => l.trim() && !l.startsWith('#')) ?? '';
  if (/^(Merge |Revert "|fixup!|squash!)/.test(header)) process.exit(0);
  if (!new RegExp(cfg.ticketPattern).test(header)) fail('Commit header', header, cfg.ticketPattern);
}
