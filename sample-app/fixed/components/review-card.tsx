import { Avatar } from "@/components/avatar";
import { RichText } from "@/components/rich-text";

/** A review as it looks on the homepage. */
export function ReviewCard({ body, name, detail, index }: { body: string; name: string; detail?: string; index?: number }) {
  return (
    <div className="review">
      <RichText source={body} />
      <div className="review-by">
        <Avatar name={name || "?"} index={index} />
        <span>{name}{detail && <span className="muted"> · {detail}</span>}</span>
      </div>
    </div>
  );
}
