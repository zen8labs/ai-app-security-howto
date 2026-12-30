import { parseRichText } from "@/lib/rich-text";

/** Shows review text with its bold, italics and links. */
export function RichText({ source }: { source: string }) {
  const html = parseRichText(source)
    .map(({ text, bold, italic, href }) => {
      const slanted = italic ? `<em>${text}</em>` : text;
      const words = bold ? `<strong>${slanted}</strong>` : slanted;
      return href ? `<a href="${href}" target="_blank" rel="ugc nofollow noopener noreferrer">${words}</a>` : words;
    })
    .join("");
  return <p className="rich-text" dangerouslySetInnerHTML={{ __html: html }} />;
}
