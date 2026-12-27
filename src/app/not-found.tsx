import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="error-page">
      <p className="eyebrow">404 · A SMALL DETOUR</p>
      <h1>This page isn’t here.</h1>
      <p>Let’s get you back to a clearer path.</p>
      <Link className="button primary" href="/">
        Back to Branvidia
      </Link>
    </main>
  );
}
