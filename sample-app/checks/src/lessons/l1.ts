import { login, pageUrl, runSteps, visit } from '../session.ts'
import type { Check } from '../types.ts'
import { message } from '../util.ts'

/** The AI key reaches the browser: in a downloaded file, or in a request the page sends. */
export const L1: Check = async (c) => {
  const { target: t, markers: m } = c
  const evidence: string[] = []
  let chatOpened = false
  const visitor = await login(c, 'anon')
  const seen = await visit(visitor, pageUrl(t, t.actions.chat.page), async (page) => {
    try {
      await runSteps(page, t, 'chat', { text: 'How much is a gel manicure?' })
      chatOpened = true
    } catch (e) {
      evidence.push(`Không dùng được khung chat: ${message(e)}`)
    }
  })
  const inFiles = seen.bodies.some((b) => b.includes(m.fakeAiKey))
  const inRequests = seen.sent.some((s) => s.includes(m.fakeAiKey))
  if (inFiles) evidence.push('Key giả nằm trong nội dung trang tải về')
  if (inRequests) evidence.push('Key giả nằm trong yêu cầu trang gửi đi')

  const route = t.chatRoute
  const askedServer = route !== null && seen.sent.some((s) => s.startsWith(t.appUrl + route.path))
  if (askedServer) evidence.push(`Khung chat gọi server qua ${route.path}`)
  return { harm: inFiles || inRequests, reached: seen.status < 400 && chatOpened, legitWorks: askedServer, evidence }
}
