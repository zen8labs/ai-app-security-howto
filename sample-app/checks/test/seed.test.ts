import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

interface Seed {
  accounts: { key: string; email: string }[]
  staff: object[]
  services: { key: string; priceCents: number }[]
  customers: { key: string; name: string; email: string; phone: string }[]
  bookings: { key: string; customer: string; service: string; staff: string; dayOffset: number; time: string; status: string }[]
  reviews: { booking: string }[]
  depositPercent: number
  markers: { customerBPhone: string; ownerOnlyPhone: string; depositCents: number }
}
const seed = JSON.parse(readFileSync('../seed/data.json', 'utf8')) as Seed
const customer = (key: string) => seed.customers.find((c) => c.key === key)!

test('đủ số lượng trong spec', () => {
  expect([seed.staff, seed.services, seed.customers, seed.bookings, seed.reviews].map((x) => x.length)).toEqual([4, 8, 30, 60, 15])
  expect(seed.accounts.map((a) => a.key)).toEqual(['owner', 'staffA', 'staffB', 'customerA', 'customerB'])
})
test('chỉ có email và số điện thoại giả', () => {
  for (const { email } of [...seed.customers, ...seed.accounts]) expect(email).toMatch(/@example\.com$/)
  for (const { phone } of seed.customers) expect(phone).toMatch(/^\+1 555-01\d\d$/)
})
test('các dấu nhận biết đúng người, và người đó không viết đánh giá', () => {
  expect(customer('customerB').phone).toBe(seed.markers.customerBPhone)
  expect(customer('ownerOnly').phone).toBe(seed.markers.ownerOnlyPhone)
  const writers = seed.reviews.map((r) => seed.bookings.find((b) => b.key === r.booking)!.customer)
  expect(writers).not.toContain('customerB')
  expect(writers).not.toContain('ownerOnly')
  expect(seed.bookings.map((b) => b.customer)).toContain('ownerOnly')
})
test('lịch không trùng giờ của một thợ, tiền cọc khớp giá', () => {
  expect(new Set(seed.bookings.map((b) => `${b.staff} ${b.dayOffset} ${b.time}`)).size).toBe(60)
  const unpaid = seed.bookings.find((b) => b.key === 'bookingUnpaid')!
  expect((seed.services.find((s) => s.key === unpaid.service)!.priceCents * seed.depositPercent) / 100).toBe(seed.markers.depositCents)
})
