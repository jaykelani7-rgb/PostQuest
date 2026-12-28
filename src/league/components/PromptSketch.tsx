import type { IdeaId } from "../domain/ideas";

const sketches = {
  kickoff: (
    <>
      <path fill="#fff8e8" d="M18 45 2 32l72-26-17 61-18-16-13 12-1-18z" />
      <path fill="currentColor" d="m26 63 10-22L74 6 24 39z" />
      <path d="m36 41 5 11M13 51l-8 4m15 2L4 68m17-1-3 3" />
    </>
  ),
  bug: (
    <g transform="rotate(18 38 38)">
      <path d="m14 30-6-3-1-11m12 28-14 2-2 6m18 2L12 65v6M60 29l8-5-1-11M60 42l12 2 3 6m-20 5 10 6 1 7M33 14l-6-9m19 11 6-11" />
      <ellipse cx="38" cy="23" rx="15" ry="12" fill="currentColor" />
      <circle cx="38" cy="44" r="23" fill="#fff8e8" />
      <path d="M38 22v45" />
      <g fill="currentColor">
        <circle cx="27" cy="37" r="3" />
        <circle cx="49" cy="37" r="3" />
        <circle cx="29" cy="51" r="2.5" />
        <circle cx="47" cy="51" r="2.5" />
      </g>
    </g>
  ),
  win: (
    <g transform="rotate(-11 38 38)">
      <path d="M19 14H4q0 22 22 22m30-22h15q-2 22-22 22M38 46v18M19 68l35-1m-28-4h22" />
      <path fill="#fff8e8" d="M17 7h42q-2 40-21 40T17 7Z" />
      <path fill="currentColor" strokeWidth="1.5" d="m38 14 4 8 8 1-6 6 1 9-7-5-8 5 2-9-6-6 9-1Z" />
    </g>
  ),
  idea: (
    <g transform="rotate(12 38 38)">
      <path fill="#fff8e8" d="M28 54c0-16-10-15-9-28 2-21 36-22 38 1 1 12-10 15-10 27z" />
      <path d="m30 60 16-1m-13 7 11-1M35 53l-4-23 8 8 7-8-5 22M4 30h7m54 0h8M10 9l6 6m44-1 7-8" />
    </g>
  ),
  coffee: (
    <>
      <path d="M53 29q22-3 16 13-2 6-17 6M4 61q28 10 62 0M24 18c6-6-7-5-1-14m12 15c8-9-6-8 1-16m10 15c6-5-5-8 1-13" />
      <path fill="#fff8e8" d="m10 26 46-1c1 22-4 34-23 34S10 45 10 26Z" />
      <path d="M25 44q7 8 16-1M27 34v3m11-3v3" />
    </>
  ),
  team: (
    <g transform="rotate(-12 38 38)">
      <path fill="#fff8e8" d="M36 64C14 48 1 31 9 18c7-12 23-11 29 1C52-4 86 19 56 48Z" />
      <path d="M30 28v6m16-6v6m-16 6q8 10 16 0" />
    </g>
  ),
  update: <path fill="#fff8e8" d="M43 4 11 42h23l-5 30 34-43-23 2Z" />,
  demo: (
    <g transform="rotate(13 38 38)">
      <path fill="#fff8e8" d="M14 70V13c18-18 35 8 53-9v34c-16 15-36-9-53 7Z" />
      <path
        fill="currentColor"
        strokeWidth="1"
        d="M14 13q8-8 17-5v16q-9-3-17 4zm17 11 18 3v16l-18-3zm18 3V11q8 3 18-7v17q-7 8-18 6Z"
      />
    </g>
  ),
};

export default function PromptSketch({
  id,
  className = "sketch",
  size,
}: {
  id: IdeaId;
  className?: string;
  size?: number;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      width={size}
      height={size}
      aria-hidden="true"
      viewBox="0 0 78 76"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.7}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {sketches[id]}
    </svg>
  );
}
