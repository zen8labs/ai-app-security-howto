import sanitizeHtml from "sanitize-html";
import { escapeHtml } from "@/lib/escape-html";
import { parseRichText } from "@/lib/rich-text";

// The only HTML a review can turn into. Anything else is removed.
const ALLOWED: sanitizeHtml.IOptions = {
  allowedTags: ["strong", "em", "a"],
  allowedAttributes: { a: ["href", "target", "rel"] },
  allowedSchemes: ["http", "https"],
  allowProtocolRelative: false,
};

/** Shows review text with its bold, italics and links. Customers write it, so any HTML they type shows as plain text. */
export function RichText({ source }: { source: string }) {
  const html = parseRichText(source)
    .map(({ text, bold, italic, href }) => {
      const plain = escapeHtml(text);
      const slanted = italic ? `<em>${plain}</em>` : plain;
      const words = bold ? `<strong>${slanted}</strong>` : slanted;
      return href ? `<a href="${escapeHtml(href)}" target="_blank" rel="ugc nofollow noopener noreferrer">${words}</a>` : words;
    })
    .join("");
  return <p className="rich-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html, ALLOWED) }} />;
}
