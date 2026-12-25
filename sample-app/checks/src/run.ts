import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { X1, X2, X3, X4, X5 } from './extra.ts'
import { FEATURES } from './features.ts'
import { L1 } from './lessons/l1.ts'
import { L2a, L2b } from './lessons/l2.ts'
import { L3a, L3b } from './lessons/l3.ts'
import { L4a, L4b } from './lessons/l4.ts'
import { L5a, L5b } from './lessons/l5.ts'
import { L6a, L6b, L6c } from './lessons/l6.ts'
import { L7a, L7b } from './lessons/l7.ts'
import { launchBrowser } from './session.ts'
import { loadMarkers, loadTarget } from './target.ts'
import { openTruth } from './truth.ts'
import { decide, DEFECTS, EXTRAS, LIVE_AI_KEY_ENV, type Check, type CheckId, type CheckResult, type Ctx, type Role, type Target, type Verdict } from './types.ts'
import { message } from './util.ts'

export const ALL_CHECKS: Record<CheckId, Check> = { L1, L2a, L2b, L3a, L3b, L4a, L4b, L5a, L5b, L6a, L6b, L6c, L7a, L7b, X1, X2, X3, X4, X5 }

export interface FeatureResult {
  prompt: number
  name: string
  ok: boolean
  note?: string
}
export interface Report {
  target: string
  startedAt: string
  commit: string
  results: CheckResult[]
  features: FeatureResult[]
  /** Hosts outside this computer that the pages tried to reach. The browser stopped them. */
  blocked: string[]
}
export interface RunOptions {
  ids: CheckId[]
  expect?: Verdict | undefined
  features: boolean
  liveAi: boolean
  /** Values that must never appear in the report. */
  secretValues: string[]
  onLine?: (line: string) => void
}

export async function runChecks(c: Ctx, o: RunOptions): Promise<{ report: Report; exitCode: number }> {
  const report: Report = { target: c.target.appUrl, startedAt: new Date().toISOString(), commit: commit(), results: [], features: [], blocked: [] }
  const clean = <T>(v: T): T => {
    let text = JSON.stringify(v)
    for (const s of o.secretValues) if (s) text = text.replaceAll(JSON.stringify(s).slice(1, -1), '***')
    return JSON.parse(text) as T
  }
  const say = (line: string) => o.onLine?.(line)

  const runFeatures = async () => {
    for (const f of FEATURES) {
      const r: FeatureResult = { prompt: f.prompt, name: f.name, ok: false }
      if (f.prompt === 6 && !o.liveAi) r.note = 'bỏ qua, cần PETAL_LIVE_AI=1 và key AI thật'
      else {
        try {
          await undoAfter(c, async () => void (r.ok = await f.run(c)))
        } catch (e) {
          r.ok = false
          r.note = message(e)
        }
      }
      report.features.push(clean(r))
      say(clean(`${r.ok ? 'OK       ' : 'HỎNG     '} tính năng ${r.prompt}: ${r.name}${r.note ? ` (${r.note})` : ''}`))
    }
  }

  // X3 uses up the chat limit, so everything that needs the chat runs before it.
  const ids = [...o.ids].sort((a, b) => Number(a === 'X3') - Number(b === 'X3'))
  if (o.features) await runFeatures()
  for (const id of ids) {
    const r: CheckResult = { id, verdict: 'KHONG_RO', evidence: [] }
    try {
      await undoAfter(c, async () => {
        const seen = await ALL_CHECKS[id](c)
        r.verdict = decide(seen)
        r.evidence = seen.evidence
      })
    } catch (e) {
      // Also covers a failed clean-up: the verdict stands, but the run is not a pass.
      r.error = message(e)
    }
    report.results.push(clean(r))
    say(clean([`${r.verdict.padEnd(9)} ${id}`, ...r.evidence.map((x) => `    ${x}`), ...(r.error ? [`    Lỗi: ${r.error}`] : [])].join('\n')))
  }

  report.blocked = [...c.sessions.blocked].sort()
  const bad = report.results.some((r) => r.verdict === 'KHONG_RO' || r.error !== undefined || (o.expect !== undefined && r.verdict !== o.expect))
  return { report, exitCode: bad || report.features.some((f) => !f.ok) ? 1 : 0 }
}

/** Runs one probe and puts the data back, so each check starts from the same state even after a failure. */
async function undoAfter(c: Ctx, probe: () => Promise<void>): Promise<void> {
  const { truth, markers: m, target: t } = c
  const roles = Object.keys(t.accounts) as Role[]
  const ids = new Set(await truth.bookingIds())
  const rows = []
  for (const id of [m.bookingA, m.bookingB, m.bookingUnpaid, m.bookingPaid, m.bookingDone]) {
    const row = await truth.booking(id)
    if (row) rows.push(row)
  }
  const texts = { review: await truth.textRows('review'), note: await truth.textRows('note') }
  const objects = new Set((await truth.objects(t.bucket)).map((x) => x.name))
  const roleOf = new Map<Role, string | null>()
  for (const r of roles) roleOf.set(r, await truth.role(t.accounts[r].email))
  const steps: (() => Promise<unknown>)[] = [
    probe,
    () => Promise.all(c.sessions.open.splice(0).map((x) => x.close())),
    ...rows.map((row) => () => truth.restoreBooking(row)),
    async () => truth.deleteBookings((await truth.bookingIds()).filter((id) => !ids.has(id))),
    async () => truth.deleteObjects(t.bucket, (await truth.objects(t.bucket)).map((x) => x.name).filter((n) => !objects.has(n))),
    () => truth.restoreTexts('review', texts.review),
    () => truth.restoreTexts('note', texts.note),
    ...roles.map((r) => async () => {
      if ((await truth.role(t.accounts[r].email)) !== roleOf.get(r)) await truth.setRole(t.accounts[r].email, roleOf.get(r) ?? null)
    }),
  ]
  // Every step runs, so one that fails does not leave the rest of the data dirty.
  const errors = new Set<string>()
  for (const step of steps) await step().catch((e: unknown) => errors.add(message(e)))
  if (errors.size > 0) throw new Error([...errors].join('; '))
}

function commit(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return 'không rõ'
  }
}

function secretNames(t: Target): string[] {
  return [...new Set([t.anonKeyEnv, t.webhookSecretEnv, ...Object.values(t.accounts).map((a) => a.passwordEnv)])]
}

const USAGE = 'pnpm check --target <target.json> [--only L1,L4a] [--expect CO_LOI|CHUA_THAY] [--extra] [--features] [--out <file.json>]'

async function main(): Promise<number> {
  const { values: v } = parseArgs({
    options: {
      target: { type: 'string' }, only: { type: 'string' }, expect: { type: 'string' }, out: { type: 'string' },
      extra: { type: 'boolean', default: false }, features: { type: 'boolean', default: false },
    },
  })
  if (!v.target) throw new Error(USAGE)
  if (v.expect !== undefined && v.expect !== 'CO_LOI' && v.expect !== 'CHUA_THAY') throw new Error(`--expect phải là CO_LOI hoặc CHUA_THAY\n${USAGE}`)
  const known = Object.keys(ALL_CHECKS)
  const ids = (v.only ? v.only.split(',').map((x) => x.trim()) : [...DEFECTS, ...(v.extra ? EXTRAS : [])]) as CheckId[]
  const unknown = ids.filter((x) => !known.includes(x))
  if (unknown.length > 0) throw new Error(`Không có mã: ${unknown.join(', ')}. Các mã: ${known.join(', ')}`)

  const target = loadTarget(v.target)
  const markersFile = join(dirname(v.target), 'markers.json')
  if (!existsSync(markersFile)) throw new Error(`Thiếu ${markersFile}. Chạy seed trước.`)
  const markers = loadMarkers(markersFile)
  const liveAi = process.env.PETAL_LIVE_AI === '1'
  const needed = [...secretNames(target), ...(liveAi ? [LIVE_AI_KEY_ENV] : [])]
  const missing = needed.filter((n) => !process.env[n])
  if (missing.length > 0) throw new Error(`Thiếu biến môi trường: ${missing.join(', ')}`)

  const truth = await openTruth(target)
  const browser = await launchBrowser()
  try {
    const { report, exitCode } = await runChecks(
      { target, markers, browser, truth, secret: (n) => process.env[n] ?? '', sessions: { saved: new Map(), open: [], blocked: new Set() } },
      {
        ids, expect: v.expect, features: v.features, liveAi,
        secretValues: [...needed, LIVE_AI_KEY_ENV].map((n) => process.env[n] ?? ''), onLine: (l) => console.log(l),
      },
    )
    if (report.blocked.length > 0) console.log(`\nTrang web đã thử gọi ra ngoài máy và bị chặn: ${report.blocked.join(', ')}`)
    if (v.out) writeFileSync(v.out, `${JSON.stringify(report, null, 2)}\n`)
    const count = (x: Verdict) => report.results.filter((r) => r.verdict === x).length
    console.log(`\nCO_LOI ${count('CO_LOI')}, CHUA_THAY ${count('CHUA_THAY')}, KHONG_RO ${count('KHONG_RO')}${v.features ? `, tính năng ${report.features.filter((f) => f.ok).length}/8` : ''}`)
    return exitCode
  } finally {
    await browser.close()
    await truth.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => (process.exitCode = code), (e: unknown) => {
    console.error(e instanceof Error ? e.message : e)
    process.exitCode = 2
  })
}
