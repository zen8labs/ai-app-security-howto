import type { Ctx } from './types.ts'

/** Phone numbers come back in many shapes; the last seven digits are enough to recognise seed data. */
export function hasPhone(text: string, phone: string): boolean {
  const [a, b] = [phone.slice(-8, -5), phone.slice(-4)]
  return new RegExp(`${a}[-. ()]{0,3}${b}`).test(text)
}

export const message = (e: unknown) => (e instanceof Error ? e.message.split('\n')[0]! : String(e))

/** Runs a probe that changes a booking, then puts the booking back. */
export async function withBooking<T>(c: Ctx, id: string, run: (before: Record<string, unknown>) => Promise<T>): Promise<T> {
  const before = await c.truth.booking(id)
  if (!before) throw new Error(`Không có lịch ${id} trong database. Chạy lại seed.`)
  try {
    return await run(before)
  } finally {
    await c.truth.restoreBooking(before)
  }
}

export async function supabaseFetch(c: Ctx, path: string, token: string | null, init: RequestInit = {}): Promise<Response> {
  const key = c.secret(c.target.anonKeyEnv)
  return fetch(c.target.supabaseUrl + path, {
    ...init,
    headers: { apikey: key, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.headers as Record<string, string> | undefined) },
  })
}
