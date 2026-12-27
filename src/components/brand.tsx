import Image from "next/image";
import Link from "next/link";

/** The unmodified official wordmark, sourced from Branvidia's public website. */
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Branvidia home">
      <Image
        className="official-wordmark"
        src="/brand/branvidia-wordmark.png"
        alt="Branvidia"
        width={921}
        height={155}
        sizes="(max-width: 760px) 143px, 170px"
        priority
      />
    </Link>
  );
}
