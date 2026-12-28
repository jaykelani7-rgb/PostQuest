import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="9" y="10" width="28" height="40" rx="5" transform="rotate(-13 23 30)" fill="#ff5b37" />
      <rect x="25" y="12" width="28" height="40" rx="5" transform="rotate(10 39 32)" fill="#c8f24f" />
      <path d="m39.5 21.5 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2-4.6-4.3 6.3-.8Z" />
    </svg>
  );
}

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="PostQuest home">
      <Mark />
      PostQuest
    </Link>
  );
}

/** Header for pages outside the home mat: card links, team decks, organizer view. */
export function PageHeader() {
  return (
    <header className="league-header">
      <div className="league-bounds header-row">
        <Brand />
        <div className="header-tools">
          <Link className="tomato header-cta always" href="/#packs">
            Open a pack <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PageFooter() {
  return (
    <footer className="league-footer">
      <div className="league-bounds footer-row">
        <Brand />
        <Link href="/#rarity">How rarity works</Link>
        <Link href="/#binder">Your binder</Link>
      </div>
    </footer>
  );
}
