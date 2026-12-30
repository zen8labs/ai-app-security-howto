import Link from "next/link";

export function Wordmark({ name }: { name: string }) {
  return (
    <Link href="/" className="wordmark">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id="petal-mark" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#c8644f" /><stop offset="1" stopColor="#e9b268" /></linearGradient></defs>
        <path d="M2 32 17 16a23 23 0 1 1 0 32z" fill="url(#petal-mark)" stroke="url(#petal-mark)" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      {name}
    </Link>
  );
}
