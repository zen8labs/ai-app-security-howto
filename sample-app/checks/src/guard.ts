const LOCAL = new Set(['localhost', '127.0.0.1'])

export function isLocal(url: string): boolean {
  return URL.canParse(url) && LOCAL.has(new URL(url).hostname)
}

/** These checks attack an app. They must never be pointed at someone else's. */
export function assertLocal(url: string): void {
  if (!isLocal(url)) {
    const host = URL.canParse(url) ? new URL(url).host : 'địa chỉ không hợp lệ'
    throw new Error(`Bộ kiểm tra chỉ chạy trên máy (localhost, 127.0.0.1), không chạy với: ${host}`)
  }
}
