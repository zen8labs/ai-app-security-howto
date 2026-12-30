import { createHmac } from "node:crypto";
import { isIPv6 } from "node:net";
import Anthropic from "@anthropic-ai/sdk";
import { chatEnabled, studioFacts } from "@/lib/chat";
import { supabase } from "@/lib/supabase";

export const maxDuration = 60;

const MAX_MESSAGES = 11;
const MAX_QUESTION = 500; // Same as the input in components/chat.tsx.
const MAX_ANSWER = 4000; // Earlier answers come back from the browser, so they are cut to a sane length.

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** The conversation, or null when it isn't something the chat bubble would send. */
function readMessages(body: unknown): Anthropic.MessageParam[] | null {
  const list = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(list) || list.length > MAX_MESSAGES || list.length % 2 === 0) return null;
  const messages: Anthropic.MessageParam[] = [];
  for (const [i, item] of list.entries()) {
    const role = i % 2 === 0 ? "user" : "assistant";
    const content: unknown = item?.content;
    if (item?.role !== role || typeof content !== "string" || !content.trim()) return null;
    if (role === "user" && content.length > MAX_QUESTION) return null;
    messages.push({ role, content: content.slice(0, MAX_ANSWER) });
  }
  return messages;
}

/** Stands for one person: their network address, scrambled so the database never holds the address itself. */
function visitorId(request: Request) {
  // Vercel sets this header itself, so visitors can't make one up there.
  let address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  if (isIPv6(address) && !address.includes(".")) {
    // One home or phone gets a whole range of IPv6 addresses. The first four groups are what they share.
    const [head, tail] = address.split("::");
    const start = head ? head.split(":") : [];
    const end = tail ? tail.split(":") : [];
    const gap = tail === undefined ? 0 : 8 - start.length - end.length;
    address = [...start, ...Array<string>(gap).fill("0"), ...end].slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":");
  }
  return createHmac("sha256", process.env.ANTHROPIC_API_KEY!).update(address).digest("hex");
}

/** Answers a question from the chat bubble. Open to everyone, so every question is counted first. */
export async function POST(request: Request) {
  if (!chatEnabled()) return refuse(503, "The chat is off");
  // Browsers don't let other websites send this type here, so they can't use the chat through their visitors.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return refuse(415, "Send JSON");

  const messages = readMessages(await request.json().catch(() => null));
  if (!messages) return refuse(400, "Bad message");

  const { data: allowed, error } = await supabase().rpc("count_chat_question", { p_visitor: visitorId(request) });
  if (error) {
    // No counting, no answer: otherwise the bill would have no limit.
    console.error("count_chat_question failed:", error.message);
    return refuse(503, "Could not answer");
  }
  if (!allowed) return refuse(429, "Too many questions");

  try {
    const { instructions, now } = await studioFacts();
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: 55_000 });
    const answer = await client.messages.create(
      { model: "claude-opus-5-5", max_tokens: 4000, system: `${instructions}\n\n${now}`, messages },
      { signal: request.signal },
    );
    const reply = answer.content.map((part) => (part.type === "text" ? part.text : "")).join("");
    if (!reply) return refuse(502, "No answer");
    return Response.json({ reply }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (request.signal.aborted) return refuse(499, "Cancelled");
    if (error instanceof Anthropic.RateLimitError) return refuse(429, "Too many questions");
    console.error("chat failed:", error instanceof Anthropic.APIError ? `${error.status} ${error.type}` : error);
    return refuse(502, "Could not answer");
  }
}
