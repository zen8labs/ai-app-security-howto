import { afterAll } from 'vitest'
import { decide, type Check, type Verdict } from '../src/types.ts'
import { closeBrowser, startFixture, type FixtureOptions } from './fixture-server.ts'

export type Fixture = Awaited<ReturnType<typeof startFixture>>
const open: Fixture[] = []
afterAll(async () => {
  await closeBrowser()
  await Promise.all(open.map((f) => f.close()))
})

export async function fixture(o?: FixtureOptions): Promise<Fixture> {
  const f = await startFixture(o)
  open.push(f)
  return f
}

/** Runs one check the way run.ts does: a thrown error counts as "unclear". */
export async function verdict(check: Check, o?: FixtureOptions): Promise<{ verdict: Verdict; evidence: string; fx: Fixture }> {
  const fx = await fixture(o)
  try {
    const seen = await check(fx.ctx)
    return { verdict: decide(seen), evidence: seen.evidence.join('\n'), fx }
  } catch (e) {
    return { verdict: 'KHONG_RO', evidence: String(e), fx }
  }
}
