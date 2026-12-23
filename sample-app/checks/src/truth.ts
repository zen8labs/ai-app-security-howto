export interface Truth {
  booking(id: string): Promise<Record<string, unknown> | null>
  setBooking(id: string, patch: Record<string, unknown>): Promise<void>
  role(email: string): Promise<string | null>
  setRole(email: string, value: string | null): Promise<void>
  userId(email: string): Promise<string | null>
  publicTables(): Promise<{ name: string; rows: number }[]>
  objects(bucket: string): Promise<{ name: string; size: number; mime: string }[]>
  /** Text rows (reviews, notes) containing the needle. */
  texts(kind: 'review' | 'note', needle: string): Promise<string[]>
  deleteTexts(kind: 'review' | 'note', needle: string): Promise<void>
  close(): Promise<void>
}
