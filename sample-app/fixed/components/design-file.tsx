import type { DesignFile } from "@/lib/data";

/** A small version of a design file. Opens it full size, through the address that checks who is asking. */
export function DesignFileLink({ booking, file, index, className }: { booking: string; file: DesignFile; index: number; className?: string }) {
  const href = `/bookings/${booking}/designs/${file.name}`;
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer">
      {file.mime_type === "application/pdf"
        ? <span className="design-pdf" aria-label={`Design file ${index + 1}, open PDF`}>PDF</span>
        // Private, so not for the image optimizer.
        : <img src={href} alt={`Design photo ${index + 1}, open full size`} />}
    </a>
  );
}
