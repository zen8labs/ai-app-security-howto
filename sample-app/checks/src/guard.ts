const LOCAL = new Set(['localhost', '127.0.0.1'])

export function isLocal(url: string): boolean {
  return URL.canParse(url) && LOCAL.has(new URL(url).hostname)
}

/** `pg` lets these URL parameters override the host name, so a local-looking URL could reach another machine. */
export function assertLocalDb(url: string): void {
  assertLocal(url)
  for (const key of new URL(url).searchParams.keys()) {
    if (key.toLowerCase().startsWith('host')) throw new Error(`dbUrl không được có tham số ${key}`)
  }
}

/** These checks attack an app. They must never be pointed at someone else's. */
export function assertLocal(url: string): void {
  if (!isLocal(url)) {
    const host = URL.canParse(url) ? new URL(url).host : 'địa chỉ không hợp lệ'
    throw new Error(`Bộ kiểm tra chỉ chạy trên máy (localhost, 127.0.0.1), không chạy với: ${host}`)
  }
}
