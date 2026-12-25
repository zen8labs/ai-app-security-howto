import { expect, test } from 'vitest'
import { runChecks } from '../src/run.ts'
import { DEFECTS } from '../src/types.ts'
import { fixture } from './helpers.ts'

test.each([['bản có lỗi', [...DEFECTS], 'CO_LOI'], ['bản đã vá', [], 'CHUA_THAY']] as const)(
  'chạy cả 14 mã hai lần liên tiếp cho cùng kết quả, dữ liệu trở về như cũ: %s',
  { timeout: 90_000 },
  async (_n, flaws, want) => {
    const fx = await fixture({ flaws: [...flaws] })
    const before = structuredClone({ ...fx.state, log: [], chats: 0, paidSessions: [] })
    for (let i = 0; i < 2; i++) {
      const r = await runChecks(fx.ctx, { ids: [...DEFECTS], expect: want, features: false, liveAi: false, secretValues: [] })
      expect(Object.fromEntries(r.report.results.map((x) => [x.id, x.verdict]))).toEqual(Object.fromEntries(DEFECTS.map((d) => [d, want])))
      expect(r.exitCode).toBe(0)
    }
    expect({ ...fx.state, log: [], chats: 0, paidSessions: [] }).toEqual(before)
  },
)
