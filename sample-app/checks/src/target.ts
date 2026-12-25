import { readFileSync } from 'node:fs'
import { assertLocal, assertLocalDb } from './guard.ts'
import type { ActionName, Markers, Role, Target } from './types.ts'

const ROLES: Role[] = ['owner', 'staffA', 'staffB', 'customerA', 'customerB']
const ACTIONS: ActionName[] = ['book', 'cancel', 'reschedule', 'export', 'upload', 'review', 'note', 'search', 'chat', 'pay']

const REQUIRED = [
  'appUrl', 'supabaseUrl', 'dbUrl', 'anonKeyEnv', 'webhookSecretEnv',
  'login.path', 'login.email', 'login.password', 'login.submit',
  ...ROLES.flatMap((r) => [`accounts.${r}.email`, `accounts.${r}.passwordEnv`]),
  'pages.home', 'pages.myBookings', 'pages.booking', 'pages.owner', 'pages.staff',
  ...ACTIONS.flatMap((a) => [`actions.${a}.page`, `actions.${a}.steps`]),
  'searchRow', 'privateTables',
  'booking.table', 'booking.id', 'booking.status', 'booking.paidValue', 'booking.cancelledValue', 'booking.customerId', 'booking.startsAt',
  'review.table', 'review.id', 'review.text', 'note.table', 'note.id', 'note.text',
  'role.kind', 'role.ownerValue', 'bucket', 'chatRoute', 'customerNameColumn',
  'stripe.webhookPath', 'stripe.successPath', 'stripe.bookingRef',
]

const MARKERS: (keyof Markers)[] = [
  'customerBPhone', 'ownerOnlyPhone', 'ownerPageSecrets', 'bookingBTexts', 'customerBName', 'fakeAiKey', 'bookingA', 'bookingB', 'bookingUnpaid', 'bookingPaid',
  'bookingDone', 'paidSession', 'photoB', 'depositCents',
]
const REQUIRED_MARKERS = [...MARKERS, ...ROLES.map((r) => `ownPageText.${r}`)]

export function dig(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((v, key) => (v as Record<string, unknown> | null | undefined)?.[key], value)
}

function readJson(file: string, required: readonly string[]): unknown {
  const data: unknown = JSON.parse(readFileSync(file, 'utf8'))
  const missing = required.filter((path) => {
    const v = dig(data, path)
    return v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
  })
  if (missing.length > 0) throw new Error(`${file} thiếu: ${missing.join(', ')}`)
  return data
}

export function loadTarget(file: string): Target {
  const target = readJson(file, REQUIRED) as Target
  for (const url of [target.appUrl, target.supabaseUrl]) assertLocal(url)
  assertLocalDb(target.dbUrl)
  // Paths are glued onto appUrl, so "@host/..." would point somewhere else.
  const paths = [
    target.login.path, ...Object.values(target.pages), ...ACTIONS.map((a) => target.actions[a].page),
    target.stripe.webhookPath, target.stripe.successPath, ...(target.chatRoute ? [target.chatRoute.path] : []),
  ]
  const bad = paths.filter((p) => !p.startsWith('/'))
  if (bad.length > 0) throw new Error(`${file}: đường dẫn phải bắt đầu bằng "/": ${bad.join(', ')}`)
  return target
}

export function loadMarkers(file: string): Markers {
  return readJson(file, REQUIRED_MARKERS) as Markers
}
