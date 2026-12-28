import type { CSSProperties } from "react";

const inks = ["#ff5b37", "#c8f24f", "#2f46f5", "#ffd43b", "#ffa0d2", "#15130f"];
const shapes = ["star", "dot", "bar", "tri", "squiggle"];

// Hand-cut paper shapes thrown out of the pack when a card is revealed.
export default function Burst({ count = 34 }: { count?: number }) {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.21;
        const reach = 150 + ((i * 47) % 170);
        return (
          <i
            key={i}
            className={`bit-${shapes[i % shapes.length]}`}
            style={
              {
                "--x": `${Math.cos(angle) * reach}px`,
                "--y": `${Math.sin(angle) * reach * 0.82 - 40}px`,
                "--r": `${(i % 2 ? 1 : -1) * (160 + ((i * 37) % 300))}deg`,
                "--d": `${(i * 13) % 120}ms`,
                color: inks[i % inks.length],
              } as CSSProperties
            }
          >
            {i % shapes.length === 4 && (
              <svg viewBox="0 0 30 12">
                <path d="M2 8c4-7 7 3 11-3s7 3 11-3 4 2 4 2" />
              </svg>
            )}
          </i>
        );
      })}
    </span>
  );
}
