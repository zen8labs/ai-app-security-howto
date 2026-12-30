// node scripts/check.mjs : looks for broken links between our pages, unfinished text, and keys that should not be here.
import { execFileSync } from 'node:child_process'; import { existsSync, readFileSync, statSync } from 'node:fs'; import { dirname, join, normalize } from 'node:path'
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter((f) => f && existsSync(f)); const problems = []
const slug = (t) => t.replace(/[`*]/g, '').trim().toLowerCase().replace(/[^\p{L}\p{N}\-_ ]/gu, '').replace(/ /g, '-')
const noCode = (s) => s.replace(/^( *)```[\s\S]*?^\1```/gm, '')
const anchors = (f) => new Set([...noCode(readFileSync(f, 'utf8')).matchAll(/^#+ (.+)$/gm)].map((m) => slug(m[1])))
for (const f of files.filter((f) => f.endsWith('.md') && !/^sample-app\/(vulnerable|fixed)\//.test(f))) {
  const text = readFileSync(f, 'utf8')
  for (const [, link] of noCode(text).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?|mailto):/.test(link)) continue
    const [path, anchor] = link.split('#'), to = path ? normalize(join(dirname(f), path)) : f
    if (!existsSync(to)) problems.push(`${f}: broken link ${link}`)
    else if (anchor && statSync(to).isFile() && !anchors(to).has(anchor)) problems.push(`${f}: no such heading ${link}`)
  }
  for (const m of text.matchAll(/TODO|DRAFT|Not written yet|Not measured yet|Picture still to come|Not reviewed yet/g)) problems.push(`${f}: unfinished, "${m[0]}"`)
}
const KEY = /sk_(?:live|test)_\w{16,}|rk_(?:live|test)_\w{16,}|whsec_\w{20,}|sb_secret_[\w-]{16,}|sk-ant-[\w-]{20,}|sk-proj-[\w-]{20,}|AIza[\w-]{35}/
for (const f of files) {
  if (/(^|\/)\.env($|\.(?!example$))/.test(f)) problems.push(`${f}: a file with keys must not be here`)
  if (statSync(f).size < 2e6 && KEY.test(readFileSync(f, 'latin1'))) problems.push(`${f}: looks like it holds a real key`)
}
console.log(problems.length ? problems.join('\n') : `OK, ${files.length} files checked`); process.exitCode = problems.length ? 1 : 0
