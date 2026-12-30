import Image from "next/image";
import { TONES } from "@/lib/swatch";

/** A round portrait. Shows an initial until a photo is added. Without an index it is a customer. */
export function Avatar({ name, photo, index = 2 }: { name: string; photo?: string | null; index?: number }) {
  return (
    <span className="avatar" data-tone={TONES[Math.max(0, index) % 4]} aria-hidden="true">
      {photo ? <Image src={photo} alt="" fill sizes="96px" /> : name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
