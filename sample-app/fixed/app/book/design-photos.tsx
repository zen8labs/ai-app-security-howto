"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { MAX_DESIGN_BYTES, MAX_DESIGNS, MAX_FILE_BYTES } from "@/lib/designs";

export type DesignPhoto = { url: string; file: Blob };

type Props = {
  photos: DesignPhoto[];
  onChange: (photos: DesignPhoto[]) => void;
  /** While photos are being prepared, the form must wait. */
  busy: boolean;
  onBusy: (busy: boolean) => void;
};

export function DesignPhotos({ photos, onChange, busy, onBusy }: Props) {
  const [problem, setProblem] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function add(files: File[]) {
    if (files.length === 0) return;
    onBusy(true);
    const room = MAX_DESIGNS - photos.length;
    const added: DesignPhoto[] = [];
    let unreadable = 0;
    let tooBig = 0;
    // One at a time: several full-size photos at once can run a phone out of memory.
    for (const file of files.slice(0, room)) {
      if (file.type === "application/pdf") {
        if (file.size < MAX_FILE_BYTES) added.push({ url: URL.createObjectURL(file), file });
        else tooBig++;
        continue;
      }
      try {
        const small = await shrink(file);
        added.push({ url: URL.createObjectURL(small), file: small });
      } catch {
        unreadable++;
      }
    }
    setProblem([
      unreadable > 0 && `We couldn't open ${unreadable === 1 ? "one of those files" : `${unreadable} of those files`}. Try a JPG, a PNG or a PDF.`,
      tooBig > 0 && "A PDF must be smaller than 10 MB.",
      files.length > room && `You can add up to ${MAX_DESIGNS} files, so we kept the first ones.`,
    ].filter(Boolean).join(" "));
    onChange([...photos, ...added]);
    onBusy(false);
  }

  function remove(photo: DesignPhoto) {
    URL.revokeObjectURL(photo.url);
    setProblem("");
    onChange(photos.filter((p) => p !== photo));
    input.current?.focus();
  }

  const full = photos.length >= MAX_DESIGNS;
  return (
    <div className="designs" role="group" aria-labelledby="designs-label">
      <span id="designs-label" className="label">Inspiration photos or PDF</span>
      <div className="design-row">
        {photos.map((photo, i) => (
          <span key={photo.url} className="design-tile">
            {/* A file on this device. */}
            {photo.file.type === "application/pdf" ? <span className="design-pdf">PDF</span> : <img src={photo.url} alt={`Design photo ${i + 1}`} />}
            <button type="button" aria-label={`Remove design file ${i + 1}`} onClick={() => remove(photo)}><Icon name="close" /></button>
          </span>
        ))}
        <label className="design-add" data-off={full || busy}>
          {/* No name: smaller copies of photos are sent, not the originals. */}
          <input
            ref={input}
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="sr-only"
            aria-describedby="designs-note"
            aria-disabled={full || busy}
            onClick={(e) => { if (full || busy) e.preventDefault(); }}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = ""; // so the same photo can be picked again after removing it
              void add(files);
            }}
          />
          <span className="sr-only">{busy ? "Adding…" : full ? `${MAX_DESIGNS} files added` : photos.length > 0 ? "Add another" : "Add photos or a PDF"}</span>
          <span aria-hidden="true">{busy ? "…" : "+"}</span>
        </label>
      </div>
      <small id="designs-note" className="muted">Show us the design you love. Up to {MAX_DESIGNS}, seen only by you and the studio.</small>
      <small role="status" className="invalid">{problem}</small>
    </div>
  );
}

/** A JPEG small enough to send on a phone connection. Redrawing also drops the location saved in the photo. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    for (const [side, quality] of [[1600, 0.85], [1600, 0.7], [1200, 0.6], [900, 0.5]]) {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) break;
      context.fillStyle = "#fff"; // JPEG has no transparency
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (blob?.type === "image/jpeg" && blob.size <= MAX_DESIGN_BYTES) return blob;
    }
    throw new Error("Could not make the photo small enough");
  } finally {
    URL.revokeObjectURL(url);
  }
}
