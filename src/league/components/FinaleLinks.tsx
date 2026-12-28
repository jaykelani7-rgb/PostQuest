import { Clapperboard, PackageOpen } from "lucide-react";
export type Tab = "movie" | "kit";
export function FinaleLinks({ open }: { open: (tab: Tab) => void }) {
  return (
    <div className="finale-links">
      <button className="line-button" onClick={() => open("movie")}>
        <Clapperboard size={17} />
        Recap movie
      </button>
      <button className="line-button" onClick={() => open("kit")}>
        <PackageOpen size={17} />
        Submission kit
      </button>
    </div>
  );
}
