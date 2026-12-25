import type { Browser, BrowserContext } from 'playwright'
import type { Truth } from './truth.ts'

export type Verdict = 'CO_LOI' | 'CHUA_THAY' | 'KHONG_RO'

export const DEFECTS = ['L1', 'L2a', 'L2b', 'L3a', 'L3b', 'L4a', 'L4b', 'L5a', 'L5b', 'L6a', 'L6b', 'L6c', 'L7a', 'L7b'] as const
export const EXTRAS = ['X1', 'X2', 'X3', 'X4', 'X5'] as const
export type DefectId = (typeof DEFECTS)[number]
export type CheckId = DefectId | (typeof EXTRAS)[number]

export interface Observation {
  /** The consequence was seen, not just suspected. */
  harm: boolean
  /** The probe got as far as the thing it is testing. */
  reached: boolean
  /** Someone with the right to do it still can. */
  legitWorks: boolean
  evidence: string[]
}

export interface CheckResult {
  id: CheckId
  verdict: Verdict
  evidence: string[]
  error?: string
}

/** A broken app must never look like a safe one: "not seen" needs both reach and a working feature. */
export function decide(o: Observation): Verdict {
  if (o.harm) return 'CO_LOI'
  return o.reached && o.legitWorks ? 'CHUA_THAY' : 'KHONG_RO'
}

export type Role = 'owner' | 'staffA' | 'staffB' | 'customerA' | 'customerB'
export type Who = Role | 'anon'

/** One UI step. `{text}` in a value and the uploaded file are supplied by the check. */
export type Step = { click: string } | { fill: string; value: string } | { upload: string } | { wait: string }
export interface Action {
  page: string
  steps: Step[]
}
export type ActionName = 'book' | 'cancel' | 'reschedule' | 'export' | 'upload' | 'review' | 'note' | 'search' | 'chat' | 'pay'

export type RoleStore =
  | { kind: 'table'; table: string; userId: string; column: string; ownerValue: string }
  | { kind: 'app_metadata' | 'user_metadata'; key: string; ownerValue: string }

export interface TextTable {
  table: string
  id: string
  text: string
}

/** Everything that differs between two AI-written versions of the same app. Page paths may contain `{id}`. */
export interface Target {
  appUrl: string
  supabaseUrl: string
  dbUrl: string
  anonKeyEnv: string
  webhookSecretEnv: string
  login: { path: string; email: string; password: string; submit: string }
  accounts: Record<Role, { email: string; passwordEnv: string }>
  pages: { home: string; myBookings: string; booking: string; owner: string; staff: string }
  actions: Record<ActionName, Action>
  searchRow: string
  privateTables: string[]
  booking: { table: string; id: string; status: string; paidValue: string; cancelledValue: string; customerId: string; startsAt: string }
  review: TextTable
  note: TextTable
  role: RoleStore
  bucket: string
  /** null when the browser calls the AI service directly. */
  chatRoute: { path: string; body: unknown } | null
  customerNameColumn: string
  /** bookingRef is the dotted path inside the Checkout Session that holds the booking ID. */
  stripe: { webhookPath: string; successPath: string; bookingRef: string }
}

/** Known values in the seed data, written by seed/apply.ts next to target.json. */
export interface Markers {
  customerBPhone: string
  ownerOnlyPhone: string
  /**
   * This week's revenue, which only the owner page shows, in every form the app may send it:
   * as shown on screen, as a plain number, and in cents.
   */
  ownerPageSecrets: string[]
  /** Texts that only the page of bookingB shows, such as its note. Not B's name: the header shows the viewer's name. */
  bookingBTexts: string[]
  /** Text that each person's own first page shows and a visitor never sees. Proves that a session is alive. */
  ownPageText: Record<Role, string>
  customerBName: string
  fakeAiKey: string
  bookingA: string
  bookingB: string
  bookingUnpaid: string
  bookingPaid: string
  bookingDone: string
  /** Checkout Session of bookingPaid. */
  paidSession: string
  /** Path of customer B's photo inside the bucket. */
  photoB: string
  /** Deposit of bookingUnpaid, in cents. */
  depositCents: number
}

export interface Ctx {
  target: Target
  markers: Markers
  browser: Browser
  truth: Truth
  secret(envName: string): string
  sessions: SessionStore
}

/** Each role logs in once per run, because Supabase limits how often one address may log in. */
export interface SessionStore {
  saved: Map<Role, { state: Awaited<ReturnType<BrowserContext['storageState']>>; accessToken: string }>
  /** Contexts to close when the current check ends. */
  open: BrowserContext[]
  /** Hosts the pages tried to reach outside this computer. */
  blocked: Set<string>
}

/** Set when the app runs with a real AI key, so that L1 can look for that key too. */
export const LIVE_AI_KEY_ENV = 'PETAL_AI_KEY'

export type Check = (c: Ctx) => Promise<Observation>
