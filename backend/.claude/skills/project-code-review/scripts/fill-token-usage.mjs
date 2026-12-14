#!/usr/bin/env node
/**
 * Fills the Token Usage placeholders of a review report from the Claude Code session transcript.
 *
 * Usage: node fill-token-usage.mjs --report <path> [--current-agent] [--transcript <path>] [--whole-session]
 *   default          main session from the last real user prompt, plus subagent entries in that window
 *   --current-agent  only the newest subagent transcript (the forked review), whole file
 *   --whole-session  the whole main transcript plus every subagent transcript
 *   --transcript     use this .jsonl instead of locating one
 * Transcripts: <CLAUDE_CONFIG_DIR or ~/.claude>/projects/<slug>/<session>.jsonl, subagents in
 * <session>/subagents/*.jsonl. Input = input + cache_creation + cache_read; total = input + output.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'

const PLACEHOLDERS = ['input_tokens', 'cache_read_tokens', 'output_tokens', 'total_tokens']
const FIELDS = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens']

const parseArgs = (argv) => {
  const opts = { report: null, transcript: null, currentAgent: false, wholeSession: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--report') opts.report = argv[++i]
    else if (arg === '--transcript') opts.transcript = argv[++i]
    else if (arg === '--current-agent') opts.currentAgent = true
    else if (arg === '--whole-session') opts.wholeSession = true
  }
  return opts
}

const slugify = (path) => path.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()

const gitRoot = () => {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', timeout: 10_000 }).trim()
  } catch {
    return null
  }
}

const newestFile = (dir, filter = (f) => f.endsWith('.jsonl')) => {
  try {
    return (
      readdirSync(dir)
        .filter(filter)
        .map((f) => join(dir, f))
        .map((p) => [p, statSync(p).mtimeMs])
        .sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    )
  } catch {
    return null
  }
}

// The session's project folder is named after the launch directory; try the cwd, its parents and the repo root.
const findProjectDir = () => {
  const projects = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects')
  if (!existsSync(projects)) return null
  const entries = new Map(readdirSync(projects).map((name) => [name.toLowerCase(), join(projects, name)]))
  const candidates = []
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    candidates.push(dir)
    if (dirname(dir) === dir) break
  }
  const root = gitRoot()
  if (root) candidates.unshift(root)
  for (const dir of candidates) {
    const hit = entries.get(slugify(dir))
    if (hit) return hit
  }
  return null
}

const readJsonl = (path) =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)]
      } catch {
        return []
      }
    })

const isRealPrompt = (e) => {
  if (e.type !== 'user' || e.isMeta || e.isSidechain || e.toolUseResult || e.isCompactSummary) return false
  const content = e.message?.content
  if (typeof content === 'string') return content.trim().length > 0
  return (
    Array.isArray(content) && content.some((c) => c.type === 'text') && !content.some((c) => c.type === 'tool_result')
  )
}

// De-duplicate by message id (streamed entries repeat it) and keep the max of each field.
const collectUsage = (entries, usageById) => {
  for (const e of entries) {
    const usage = e.type === 'assistant' ? e.message?.usage : null
    if (!usage) continue
    const id = e.message?.id ?? e.uuid
    const prev = usageById.get(id) ?? {}
    usageById.set(id, Object.fromEntries(FIELDS.map((f) => [f, Math.max(prev[f] ?? 0, usage[f] ?? 0)])))
  }
  return usageById
}

const subagentFiles = (sessionFile) => {
  const dir = join(dirname(sessionFile), basename(sessionFile, '.jsonl'), 'subagents')
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith('.jsonl'))
      .map((f) => join(dir, f))
  } catch {
    return []
  }
}

const newestSubagent = (projectDir) => {
  try {
    return (
      readdirSync(projectDir)
        .map((name) => join(projectDir, name, 'subagents'))
        .filter((dir) => existsSync(dir))
        .map((dir) => newestFile(dir))
        .filter(Boolean)
        .map((p) => [p, statSync(p).mtimeMs])
        .sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    )
  } catch {
    return null
  }
}

const measure = (opts) => {
  const projectDir = opts.transcript ? null : findProjectDir()
  if (opts.currentAgent) {
    const file = opts.transcript ?? (projectDir && newestSubagent(projectDir))
    if (!file || !existsSync(file)) return null
    return { source: file, mode: 'current-agent', usage: collectUsage(readJsonl(file), new Map()) }
  }
  const session = opts.transcript ?? (projectDir && newestFile(projectDir))
  if (!session || !existsSync(session)) return null
  const main = readJsonl(session)
  const usage = new Map()
  if (opts.wholeSession) {
    collectUsage(main, usage)
    subagentFiles(session).forEach((f) => collectUsage(readJsonl(f), usage))
    return { source: session, mode: 'whole-session', usage }
  }
  const startIdx = main.findLastIndex(isRealPrompt)
  const start = startIdx >= 0 ? Date.parse(main[startIdx].timestamp) || 0 : 0
  collectUsage(main.slice(Math.max(startIdx, 0)), usage)
  subagentFiles(session).forEach((f) =>
    collectUsage(
      readJsonl(f).filter((e) => (Date.parse(e.timestamp) || 0) >= start),
      usage
    )
  )
  return { source: session, mode: 'since-last-prompt', usage }
}

const main = () => {
  const opts = parseArgs(process.argv.slice(2))
  if (!opts.report || !existsSync(opts.report)) {
    console.log(JSON.stringify({ updated: false, error: `Report not found: ${opts.report ?? '(missing --report)'}` }))
    return 1
  }
  const text = readFileSync(opts.report, 'utf8')
  if (!PLACEHOLDERS.some((p) => text.includes(`{{${p}}}`))) {
    console.log(JSON.stringify({ updated: false, report: opts.report, reason: 'no placeholders' }))
    return 0
  }
  const result = measure(opts)
  let values
  let summary
  if (!result || !result.usage.size) {
    values = Object.fromEntries(PLACEHOLDERS.map((p) => [p, 'Not available']))
    summary = { available: false }
  } else {
    const sum = (f) => [...result.usage.values()].reduce((s, u) => s + (u[f] ?? 0), 0)
    const input = sum('input_tokens') + sum('cache_creation_input_tokens') + sum('cache_read_input_tokens')
    const cacheRead = sum('cache_read_input_tokens')
    const output = sum('output_tokens')
    const fmt = (n) => n.toLocaleString('en-US')
    values = {
      input_tokens: fmt(input),
      cache_read_tokens: fmt(cacheRead),
      output_tokens: fmt(output),
      total_tokens: fmt(input + output),
    }
    summary = {
      available: true,
      source: result.source,
      mode: result.mode,
      messages: result.usage.size,
      input,
      cacheRead,
      output,
      total: input + output,
    }
  }
  writeFileSync(
    opts.report,
    text.replace(/\{\{(input_tokens|cache_read_tokens|output_tokens|total_tokens)\}\}/g, (_, key) => values[key])
  )
  console.log(JSON.stringify({ updated: true, report: opts.report, ...summary }))
  return 0
}

process.exitCode = main()
