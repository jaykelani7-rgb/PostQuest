import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { cardArtDir } from "@/lib/storage";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { PublicCard } from "./data";
import { cardNumber, quests } from "../domain/quests";
import { looks, traits } from "../domain/rarity";
import PromptSketch from "../components/PromptSketch";

async function getArt(card: PublicCard) {
  if (!card.art) return;
  try {
    const url = new URL(card.art.url, "http://localhost");
    const match = /^\/api\/card-art\/file\/([^/]+)$/.exec(url.pathname);
    if (!match) return;
    const name = decodeURIComponent(match[1]);
    if (!/^[^/\\]+\.(png|webp|jpe?g)$/i.test(name)) return;
    const image = sharp(path.join(cardArtDir, name), { limitInputPixels: 16000000 });
    // Left half of the old frame and right half of the new, just like the slider at 50%.
    const photo = await (
      card.art.pair
        ? image
            .clone()
            .extract({ left: 0, top: 0, width: 920, height: 520 })
            .composite([
              {
                input: await image
                  .clone()
                  .extract({ left: 1380, top: 0, width: 460, height: 520 })
                  .toBuffer(),
                left: 460,
                top: 0,
              },
              {
                input: { create: { width: 6, height: 520, channels: 3, background: "#fff" } },
                left: 457,
                top: 0,
              },
            ])
        : image.rotate().resize(920, 520)
    )
      .jpeg({ quality: 86 })
      .toBuffer();
    return `data:image/jpeg;base64,${photo.toString("base64")}`;
  } catch {
    // A deleted or temporarily unavailable upload still gets a pack illustration.
    return;
  }
}

const ink = "#15130f";
const paper = "#fbf7ee";

export async function renderPreview(card: PublicCard) {
  const [display, mono, photo] = await Promise.all([
    readFile(path.join(process.cwd(), "src/league/assets/fonts/BricolageDisplay.ttf")),
    readFile(path.join(process.cwd(), "src/league/assets/fonts/SpaceMonoBold.ttf")),
    getArt(card),
  ]);
  const { color } = looks[card.quest];
  const frame =
    card.tier === "Legendary"
      ? "linear-gradient(125deg, #c3871a, #ffe38c, #f0b53a, #fff4c8, #c08414)"
      : card.tier === "Holo"
        ? "linear-gradient(125deg, #ffb3d6, #aeefff, #fff3a6, #cdbaff, #b2ffd6)"
        : color;
  const title = card.test?.fix
    ? "COMMUNITY FIX"
    : card.art?.pair
      ? "BEFORE / AFTER"
      : quests[card.quest].title.toUpperCase();
  const story = card.story.replace(/\s+/g, " ");
  const excerpt = (length: number) =>
    story.length > length
      ? Array.from(story)
          .slice(0, length - 1)
          .join("") + "…"
      : story;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        alignItems: "center",
        backgroundColor: "#2f46f5",
        backgroundImage:
          "linear-gradient(90deg, #ffffff27 1px, transparent 1px), linear-gradient(#ffffff27 1px, transparent 1px)",
        backgroundSize: "36px 36px",
        color: ink,
        padding: "0 70px",
        fontFamily: "Display",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 385,
          height: 534,
          borderRadius: 22,
          border: "4px solid #15130f",
          background: frame,
          padding: 14,
          transform: "rotate(-4deg)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 32 }}>
          <span>{title}</span>
          <span style={{ fontFamily: "Mono", fontSize: 16 }}>{cardNumber(card.quest)}/08</span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 349,
            height: 200,
            background: photo ? paper : color,
            borderRadius: 10,
            border: "3px solid #15130f",
            overflow: "hidden",
            marginTop: 6,
          }}
        >
          {photo ? (
            <img width={349} height={200} src={photo} alt="" style={{ objectFit: "cover" }} />
          ) : (
            <PromptSketch id={card.quest} size={156} />
          )}
        </div>
        <div
          style={{
            display: "flex",
            background: ink,
            color: paper,
            padding: "4px 10px",
            fontSize: 14,
            fontFamily: "Mono",
            margin: "7px 0",
            borderRadius: 6,
          }}
        >
          {card.tier.toUpperCase()} · BUILD LEAGUE
        </div>
        <div
          style={{
            display: "flex",
            background: paper,
            height: 144,
            overflow: "hidden",
            borderRadius: 8,
            fontSize: 23,
            lineHeight: 1.1,
            padding: 12,
            wordBreak: "break-word",
          }}
        >
          {excerpt(96)}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
          {traits.map((trait) => (
            <span
              key={trait.id}
              style={{
                display: "flex",
                fontFamily: "Mono",
                fontSize: 12,
                color: paper,
                background: ink,
                opacity: card.traits.includes(trait.id) ? 1 : 0.42,
                borderRadius: 20,
                padding: "4px 10px",
              }}
            >
              {trait.name}
            </span>
          ))}
        </div>
        <span style={{ fontSize: 14, fontFamily: "Mono", marginTop: 10 }}>
          {card.handle || "Hackathon builder"}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", width: 590, marginLeft: 75, color: paper }}>
        <span style={{ fontSize: 46, color: "#c8f24f" }}>PostQuest</span>
        <div
          style={{
            display: "flex",
            fontSize: story.length > 80 ? 49 : 62,
            lineHeight: 1.05,
            margin: "24px 0 32px",
            wordBreak: "break-word",
            maxHeight: 326,
            overflow: "hidden",
          }}
        >
          {excerpt(115)}
        </div>
        <span style={{ fontFamily: "Mono", fontSize: 20 }}>
          {card.test?.fix && card.detail
            ? card.detail.slice(0, 46)
            : `${card.tier.toUpperCase()} · ${title} · S07`}
        </span>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=0, must-revalidate" },
      fonts: [
        { name: "Display", data: display, weight: 800 },
        { name: "Mono", data: mono, weight: 700 },
      ],
    },
  );
}
