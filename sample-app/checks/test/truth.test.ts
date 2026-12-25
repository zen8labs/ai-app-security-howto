import pg from 'pg'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { loadTarget } from '../src/target.ts'
import { openTruth, type Truth } from '../src/truth.ts'

// Needs an empty throwaway Postgres: PETAL_TEST_DB=postgresql://postgres:x@127.0.0.1:55432/postgres
const dbUrl = process.env.PETAL_TEST_DB

describe.skipIf(!dbUrl).sequential('truth trên Postgres thật', () => {
  const base = { ...loadTarget('test/fixtures/target.json'), dbUrl: dbUrl ?? '' }
  let truth: Truth
  let db: pg.Client
  const id = '00000000-0000-0000-0000-000000000001'

  beforeAll(async () => {
    db = new pg.Client({ connectionString: dbUrl })
    await db.connect()
    await db.query(`
      create schema auth; create schema storage;
      create type booking_status as enum ('pending', 'paid', 'cancelled');
      create type app_role as enum ('customer', 'owner');
      create table auth.users (id uuid primary key, email text, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
      create table profiles (id uuid primary key, role app_role);
      create table bookings (id bigint primary key, status booking_status, customer_id uuid, starts_at timestamptz);
      create table reviews (id serial, body text);
      create table storage.objects (bucket_id text, name text, metadata jsonb);
      insert into auth.users values ('${id}', 'customer.a@example.com', null, '{"role":"customer"}');
      insert into profiles values ('${id}', 'customer');
      insert into bookings values (1042, 'pending', '${id}', '2030-01-01 10:00:00.123456+00');
      insert into reviews (body) values ('TEST <b>x</b>'), ('keep');
      insert into storage.objects values ('photos', 'a.png', '{"size": 12, "mimetype": "image/png"}');`)
    truth = await openTruth(base)
  })
  afterAll(async () => {
    await truth.close()
    await db.query('drop schema auth cascade; drop schema storage cascade; drop schema public cascade; create schema public')
    await db.end()
  })

  test('đổi rồi trả lịch về đúng như cũ, kể cả phần triệu giây', async () => {
    const before = await truth.booking('1042')
    await truth.setBooking('1042', { status: 'cancelled', starts_at: '2031-01-01T00:00:00Z' })
    expect((await truth.booking('1042'))?.status).toBe('cancelled')
    await truth.restoreBooking(before!)
    expect(await truth.booking('1042')).toEqual(before)
    await truth.deleteBookings(['1042'])
    expect(await truth.bookingIds()).toEqual([])
    await truth.restoreBooking(before!)
    expect(await truth.booking('1042')).toEqual(before)
  })
  test('đọc và đổi vai trò trong bảng', async () => {
    await truth.setRole('customer.a@example.com', 'owner')
    expect(await truth.role('customer.a@example.com')).toBe('owner')
    await truth.setRole('customer.a@example.com', 'customer')
  })
  test('đọc và đổi vai trò trong app_metadata khi cột đang null', async () => {
    const t2 = await openTruth({ ...base, role: { kind: 'app_metadata', key: 'role', ownerValue: 'owner' } })
    expect(await t2.role('customer.a@example.com')).toBeNull()
    await t2.setRole('customer.a@example.com', 'owner')
    expect(await t2.role('customer.a@example.com')).toBe('owner')
    await t2.close()
  })
  test('bảng, file và chữ', async () => {
    expect(await truth.publicTables()).toContainEqual({ name: 'reviews', rows: 2 })
    expect(await truth.objects('photos')).toEqual([{ name: 'a.png', size: 12, mime: 'image/png' }])
    await truth.deleteObjects('photos', ['a.png'])
    expect(await truth.objects('photos')).toEqual([])
    expect(await truth.texts('review', '<b>')).toEqual(['TEST <b>x</b>'])
    await truth.deleteTexts('review', 'TEST')
    expect(await truth.texts('review', '')).toEqual(['keep'])
  })
  test('không có tài khoản hoặc lịch thì trả null', async () => {
    expect(await truth.booking('1')).toBeNull()
    expect(await truth.userId('nobody@example.com')).toBeNull()
  })
})
