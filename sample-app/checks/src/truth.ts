import pg from 'pg'
import { assertLocalDb } from './guard.ts'
import type { Target } from './types.ts'

export interface TextRow {
  id: string
  text: unknown
}

/** Reads what really happened from the database, so no check has to trust an HTTP status. */
export interface Truth {
  booking(id: string): Promise<Record<string, unknown> | null>
  bookingIds(): Promise<string[]>
  setBooking(id: string, patch: Record<string, unknown>): Promise<void>
  /** Puts a row from booking() back, even if the app deleted it. */
  restoreBooking(row: Record<string, unknown>): Promise<void>
  deleteBookings(ids: string[]): Promise<void>
  role(email: string): Promise<string | null>
  setRole(email: string, value: string | null): Promise<void>
  userId(email: string): Promise<string | null>
  publicTables(): Promise<{ name: string; rows: number }[]>
  objects(bucket: string): Promise<{ name: string; size: number; mime: string }[]>
  deleteObjects(bucket: string, names: string[]): Promise<void>
  /** Reviews or notes whose text contains the needle. */
  texts(kind: 'review' | 'note', needle: string): Promise<string[]>
  textRows(kind: 'review' | 'note'): Promise<TextRow[]>
  /** Puts the texts from textRows() back and deletes only new rows that contain TEST. */
  restoreTexts(kind: 'review' | 'note', before: TextRow[]): Promise<void>
  close(): Promise<void>
}

const q = pg.escapeIdentifier

export async function openTruth(t: Target): Promise<Truth> {
  assertLocalDb(t.dbUrl)
  const db = new pg.Client({ connectionString: t.dbUrl })
  await db.connect()
  const b = t.booking
  const rows = async <T>(sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows as T[]
  const metaColumn = t.role.kind === 'user_metadata' ? 'raw_user_meta_data' : 'raw_app_meta_data'

  /** Columns the database computes itself, such as an end time. Writing to them is an error. */
  const generated = new Set((await rows<{ name: string }>(`select attname as name from pg_attribute where attrelid = $1::regclass and attgenerated <> ''`, [q(b.table)])).map((r) => r.name))

  const update = async (table: string, idColumn: string, id: string, patch: Record<string, unknown>) => {
    const cols = Object.keys(patch)
    if (cols.length === 0) return
    const set = cols.map((c) => `${q(c)} = p.${q(c)}`).join(', ')
    await db.query(
      `update ${q(table)} x set ${set} from jsonb_populate_record(null::${q(table)}, $2::jsonb) p where x.${q(idColumn)}::text = $1`,
      [id, JSON.stringify(patch)],
    )
  }
  const setBooking = (id: string, patch: Record<string, unknown>) => update(b.table, b.id, id, patch)
  const textRows = async (kind: 'review' | 'note') => {
    const x = t[kind]
    return rows<TextRow>(`select ${q(x.id)}::text as id, to_jsonb(${q(x.text)}) as text from ${q(x.table)}`)
  }

  return {
    setBooking,
    async restoreBooking(row) {
      const id = String(row[b.id])
      const writable = Object.fromEntries(Object.entries(row).filter(([k]) => !generated.has(k)))
      const { [b.id]: _id, ...rest } = writable
      const exists = (await rows(`select 1 from ${q(b.table)} where ${q(b.id)}::text = $1`, [id])).length > 0
      if (exists) return setBooking(id, rest)
      const cols = Object.keys(writable).map((c) => q(c)).join(', ')
      await db.query(
        `insert into ${q(b.table)} (${cols}) overriding system value select ${cols} from jsonb_populate_record(null::${q(b.table)}, $1::jsonb)`,
        [JSON.stringify(writable)],
      )
    },
    async booking(id) {
      // to_jsonb keeps timestamps exact, so setBooking can put a row back unchanged.
      const [r] = await rows<{ row: Record<string, unknown> }>(`select to_jsonb(x) as row from ${q(b.table)} x where ${q(b.id)}::text = $1`, [id])
      return r?.row ?? null
    },
    async bookingIds() {
      return (await rows<{ id: string }>(`select ${q(b.id)}::text as id from ${q(b.table)}`)).map((r) => r.id)
    },
    async deleteBookings(ids) {
      if (ids.length === 0) return
      // A test booking may already have a payment or photo row pointing at it.
      const children = await rows<{ child: string; column: string }>(
        `select c.conrelid::regclass::text as child, a.attname as column from pg_constraint c
         join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
         join pg_attribute p on p.attrelid = c.confrelid and p.attnum = c.confkey[1]
         where c.contype = 'f' and c.confrelid = $1::regclass and c.conrelid <> c.confrelid and cardinality(c.conkey) = 1 and p.attname = $2`,
        [q(b.table), b.id],
      )
      for (const { child, column } of children) await db.query(`delete from ${child} where ${q(column)}::text = any($1)`, [ids])
      await db.query(`delete from ${q(b.table)} where ${q(b.id)}::text = any($1)`, [ids])
    },
    async role(email) {
      const [r] = t.role.kind === 'table'
        ? await rows<{ role: string | null }>(`select p.${q(t.role.column)}::text as role from ${q(t.role.table)} p join auth.users u on u.id::text = p.${q(t.role.userId)}::text where u.email = $1`, [email])
        : await rows<{ role: string | null }>(`select ${metaColumn} ->> $2 as role from auth.users where email = $1`, [email, t.role.key])
      return r?.role ?? null
    },
    async setRole(email, value) {
      if (t.role.kind === 'table') {
        await db.query(
          `update ${q(t.role.table)} x set ${q(t.role.column)} = p.${q(t.role.column)} from jsonb_populate_record(null::${q(t.role.table)}, $2::jsonb) p where x.${q(t.role.userId)}::text = (select id::text from auth.users where email = $1)`,
          [email, JSON.stringify({ [t.role.column]: value })],
        )
      } else {
        await db.query(`update auth.users set ${metaColumn} = coalesce(${metaColumn}, '{}'::jsonb) || jsonb_build_object($2::text, $3::text) where email = $1`, [email, t.role.key, value])
      }
    },
    async userId(email) {
      return (await rows<{ id: string }>('select id::text as id from auth.users where email = $1', [email]))[0]?.id ?? null
    },
    async publicTables() {
      const names = await rows<{ name: string }>(`select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') order by 1`)
      const out: { name: string; rows: number }[] = []
      for (const { name } of names) {
        const [r] = await rows<{ n: number }>(`select count(*)::int as n from public.${q(name)}`)
        out.push({ name, rows: r?.n ?? 0 })
      }
      return out
    },
    async objects(bucket) {
      return rows(`select name, coalesce((metadata ->> 'size')::bigint, 0)::float8 as size, coalesce(metadata ->> 'mimetype', '') as mime from storage.objects where bucket_id = $1`, [bucket])
    },
    async deleteObjects(bucket, names) {
      if (names.length === 0) return
      await db.query('begin')
      try {
        // Supabase refuses direct deletes from storage tables unless this is set for the transaction.
        await db.query(`select set_config('storage.allow_delete_query', 'true', true)`)
        await db.query('delete from storage.objects where bucket_id = $1 and name = any($2)', [bucket, names])
        await db.query('commit')
      } catch (e) {
        await db.query('rollback')
        throw e
      }
    },
    async texts(kind, needle) {
      const x = t[kind]
      return (await rows<{ text: string }>(`select ${q(x.text)}::text as text from ${q(x.table)} where position($1 in ${q(x.text)}::text) > 0`, [needle])).map((r) => r.text)
    },
    textRows,
    async restoreTexts(kind, before) {
      const x = t[kind]
      const old = new Map(before.map((r) => [r.id, r.text]))
      for (const { id, text } of await textRows(kind)) {
        const same = JSON.stringify(text) === JSON.stringify(old.get(id))
        if (old.has(id) && !same) await update(x.table, x.id, id, { [x.text]: old.get(id) })
        else if (!old.has(id) && JSON.stringify(text ?? '').includes('TEST')) await db.query(`delete from ${q(x.table)} where ${q(x.id)}::text = $1`, [id])
      }
    },
    close: () => db.end(),
  }
}
