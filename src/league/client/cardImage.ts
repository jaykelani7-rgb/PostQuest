import type { Idea } from "../domain/ideas";
import { cardNumber, quests } from "../domain/quests";
import {
  evaluate,
  glyphs,
  looks,
  tiers,
  traits,
  type Draft,
  type Pattern,
  type Tier,
} from "../domain/rarity";

const ink = "#15130f";
const paper = "#fbf7ee";
const display = '"Bricolage Grotesque Variable", sans-serif';
const mono = '"Space Mono", monospace';

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const attempt = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(attempt).width > width) {
      lines.push(line);
      line = word;
    } else line = attempt;
  }
  if (line) lines.push(line);
  return lines;
}

async function picture(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

/** Draw an image to fill a box, cropping the overflow like CSS object-fit: cover. */
function cover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

async function sketch(svg: SVGSVGElement, color: string, fill: string) {
  const markup = new XMLSerializer()
    .serializeToString(svg)
    .replaceAll("currentColor", color)
    .replaceAll("#fff8e8", fill);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  return image;
}

function pattern(
  ctx: CanvasRenderingContext2D,
  kind: Pattern,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  color: string,
) {
  const cx = x + w / 2;
  const cy = y + h * 0.58;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (kind === "rings") {
    for (let r = w; r > 0; r -= 3.4 * u) {
      ctx.fillStyle = Math.round(r / (3.4 * u)) % 2 ? color : paper;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "burst") {
    for (let i = 0; i < 28; i += 2) {
      const a = (i / 28) * Math.PI * 2;
      const b = ((i + 1) / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * w);
      ctx.lineTo(cx + Math.cos(b) * w, cy + Math.sin(b) * w);
      ctx.fill();
    }
  } else if (kind === "checks") {
    const s = 5.6 * u;
    for (let i = 0; i * s < w; i++)
      for (let j = 0; j * s < h; j++) if ((i + j) % 2 === 0) ctx.fillRect(x + i * s, y + j * s, s, s);
  } else if (kind === "grid") {
    ctx.lineWidth = 0.5 * u;
    for (let i = 0; i < w; i += 6 * u) ctx.strokeRect(x + i, y - u, 0, h + 2 * u);
    for (let j = 0; j < h; j += 6 * u) ctx.strokeRect(x - u, y + j, w + 2 * u, 0);
  } else if (kind === "dots") {
    for (let i = 0; i < w + 5 * u; i += 4.6 * u)
      for (let j = 0, row = 0; j < h + 5 * u; j += 4.6 * u, row++) {
        ctx.beginPath();
        ctx.arc(x + i + (row % 2 ? 2.3 * u : 0), y + j, 1.25 * u, 0, Math.PI * 2);
        ctx.fill();
      }
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 4);
    for (let i = -w * 1.5; i < w * 1.5; i += 7 * u) ctx.fillRect(i, -w * 1.5, 3.5 * u, w * 3);
    ctx.restore();
  }
}

export async function drawCardImage(
  card: HTMLElement,
  idea: Idea,
  draft: Draft,
  handle: string,
  tier: Tier,
  art?: string | null,
  earnedTraits?: readonly string[],
  options: {
    before?: string | null;
    label?: string;
    qr?: HTMLCanvasElement | null;
    eventMode?: boolean;
  } = {},
) {
  const svg = card.querySelector<SVGSVGElement>("svg.riso-ink")!;
  const look = looks[idea.id];
  const [top, shadow, photo, before] = await Promise.all([
    sketch(svg, ink, "#fff8e8"),
    sketch(svg, look.riso, look.riso),
    art ? picture(art) : null,
    options.before ? picture(options.before) : null,
    document.fonts.load(`800 60px ${display}`),
    document.fonts.load(`500 30px ${display}`),
    document.fonts.load(`700 20px ${mono}`),
    document.fonts.load(`400 20px ${mono}`),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;

  // The cutting mat from the hero, with its measuring grid.
  ctx.fillStyle = "#2f46f5";
  ctx.fillRect(0, 0, 1080, 1350);
  for (let i = 0; i <= 1080; i += 30) {
    ctx.fillStyle = i % 150 === 0 ? "#ffffff3d" : "#ffffff1c";
    ctx.fillRect(i, 0, i % 150 === 0 ? 2 : 1, 1350);
  }
  for (let j = 0; j <= 1350; j += 30) {
    ctx.fillStyle = j % 150 === 0 ? "#ffffff3d" : "#ffffff1c";
    ctx.fillRect(0, j, 1080, j % 150 === 0 ? 2 : 1);
  }

  const W = 720;
  const u = W / 100;
  const H = 140 * u;
  const ox = 180;
  const oy = 112;
  const p = 4 * u;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.shadowColor = "#05082f88";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 34;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 4.5 * u);
  if (tier === "Legendary") {
    const gold = ctx.createLinearGradient(0, 0, W, H);
    ["#c3871a", "#ffe38c", "#f0b53a", "#fff4c8", "#c08414"].forEach((c, i) => gold.addColorStop(i / 4, c));
    ctx.fillStyle = gold;
  } else ctx.fillStyle = look.color;
  ctx.fill();
  ctx.shadowColor = "transparent";
  // Foil catches light on the frame only; the printed boxes are drawn over it.
  if (tier !== "Common") {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 4.5 * u);
    ctx.clip();
    const foil = ctx.createLinearGradient(0, 0, W, H);
    const stops =
      tier === "Holo"
        ? ["#ff7fbf", "#7fe8ff", "#fff27f", "#a98bff", "#7fffc1", "#ff7fbf"]
        : tier === "Legendary"
          ? ["#fff6d0", "#ffffff00", "#ffe9a0", "#ffffff00", "#fff6d0"]
          : ["#ffffff00", "#dfe6ff", "#ffffff00", "#dfe6ff", "#ffffff00"];
    stops.forEach((c, i) => foil.addColorStop(i / (stops.length - 1), c));
    ctx.globalCompositeOperation = tier === "Holo" ? "soft-light" : "overlay";
    ctx.globalAlpha = tier === "Holo" ? 0.8 : 0.55;
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  ctx.lineWidth = 0.7 * u;
  ctx.strokeStyle = ink;
  ctx.stroke();

  // Header
  ctx.fillStyle = ink;
  ctx.font = `800 ${7.2 * u}px ${display}`;
  ctx.fontStretch = "condensed";
  ctx.fillText(quests[idea.id].title.toUpperCase(), p + 0.6 * u, p + 7.6 * u, 62 * u);
  ctx.fontStretch = "normal";
  ctx.textAlign = "right";
  ctx.font = `700 ${3.4 * u}px ${mono}`;
  const number = cardNumber(idea.id);
  ctx.fillText(`${number}/08 ${glyphs[tier]}`, W - p - 0.6 * u, p + 7 * u);
  ctx.textAlign = "left";

  // Art window
  const ay = p + 11 * u;
  const ah = 52 * u;
  const aw = W - 2 * p;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(p, ay, aw, ah, 2.2 * u);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.clip();
  if (photo) {
    cover(ctx, photo, p, ay, aw, ah);
    if (before) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(p, ay, aw / 2, ah);
      ctx.clip();
      cover(ctx, before, p, ay, aw, ah);
      ctx.restore();
      ctx.fillStyle = paper;
      ctx.fillRect(W / 2 - 2, ay, 4, ah);
    }
    // The pack's mark rides along as a sticker so a screenshot still reads as this card.
    const r = 7.5 * u;
    const cx = p + aw - r - 2.2 * u;
    const cy = ay + ah - r - 2.2 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = look.color;
    ctx.fill();
    ctx.lineWidth = 0.5 * u;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.drawImage(top, cx - r * 0.72, cy - r * 0.72, r * 1.44, r * 1.44);
  } else {
    ctx.globalAlpha = 0.9;
    pattern(ctx, look.pattern, p, ay, aw, ah, u, look.color);
    ctx.globalAlpha = 1;
    const size = 42 * u;
    const sx = p + (aw - size) / 2;
    const sy = ay + (ah - size) / 2 + 2 * u;
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(shadow, sx + 1.8 * u, sy + 1.3 * u, size, size);
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(top, sx, sy, size, size);
  }
  ctx.font = `700 ${2.5 * u}px ${mono}`;
  const label = options.label || (before ? "BEFORE / AFTER" : "S07 · HACKATHON");
  const lw = ctx.measureText(label).width;
  ctx.fillStyle = paper;
  ctx.fillRect(p + 2 * u, ay + 2 * u, lw + 2.4 * u, 4.6 * u);
  ctx.fillStyle = ink;
  ctx.fillText(label, p + 3.2 * u, ay + 5.2 * u);
  ctx.restore();
  ctx.lineWidth = 0.6 * u;
  ctx.beginPath();
  ctx.roundRect(p, ay, aw, ah, 2.2 * u);
  ctx.stroke();

  // Type line
  const ty = ay + ah + 2 * u;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.roundRect(p, ty, aw, 6.4 * u, 1.2 * u);
  ctx.fill();
  ctx.fillStyle = paper;
  ctx.font = `700 ${2.9 * u}px ${mono}`;
  ctx.fillText(idea.title.toUpperCase(), p + 2.4 * u, ty + 4.3 * u);
  ctx.textAlign = "right";
  ctx.fillText(tier.toUpperCase(), W - p - 2.4 * u, ty + 4.3 * u);
  ctx.textAlign = "left";

  // Text box
  const by = ty + 8.4 * u;
  const bh = 117 * u - by;
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.roundRect(p, by, aw, bh, 1.6 * u);
  ctx.fill();
  const story = draft.story.trim();
  let font = story.length < 70 ? 5.4 : story.length < 130 ? 4.6 : story.length < 190 ? 4 : 3.5;
  let lines: string[];
  do {
    ctx.font = `600 ${font * u}px ${display}`;
    lines = wrap(ctx, story, aw - 6 * u);
    font -= 0.2;
  } while (lines.length * (font + 0.2) * 1.18 > bh / u - 5 && font > 2.6);
  font += 0.2;
  ctx.fillStyle = ink;
  let line = by + 3 * u + font * u;
  for (const text of lines) {
    ctx.fillText(text, p + 3 * u, line, aw - 6 * u);
    line += font * u * 1.18;
  }
  const detail = draft.detail.trim();
  if (detail) {
    ctx.font = `450 ${3.2 * u}px ${display}`;
    ctx.fillStyle = "#5d574d";
    line += 0.8 * u;
    for (const text of wrap(ctx, detail, aw - 6 * u)) {
      if (line > by + bh - 2.4 * u) break;
      ctx.fillText(text, p + 3 * u, line, aw - 6 * u);
      line += 3.2 * u * 1.25;
    }
  }

  // Traits
  const earned: readonly string[] = earnedTraits ?? evaluate(idea, draft).earned;
  const pill = (aw - 3 * 1.6 * u) / 4;
  traits.forEach((trait, i) => {
    const x = p + i * (pill + 1.6 * u);
    const y = 119 * u;
    ctx.beginPath();
    ctx.roundRect(x, y, pill, 6 * u, 3 * u);
    const on = earned.includes(trait.id);
    ctx.fillStyle = on ? ink : "#ffffff55";
    ctx.fill();
    ctx.setLineDash(on ? [] : [0.9 * u, 0.7 * u]);
    ctx.lineWidth = 0.4 * u;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = on ? paper : "#15130f99";
    ctx.font = `700 ${2.5 * u}px ${mono}`;
    ctx.textAlign = "center";
    ctx.fillText(trait.name.toUpperCase(), x + pill / 2, y + 3.9 * u);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = ink;
  ctx.font = `700 ${2.7 * u}px ${mono}`;
  ctx.fillText(handle.trim() || "Hackathon builder", p + 0.6 * u, 134.6 * u, 50 * u);
  ctx.textAlign = "right";
  ctx.fillText(
    options.eventMode ? "#SarvamYearEndHackathon" : "#BuildInPublic",
    W - p - 0.6 * u,
    134.6 * u,
    40 * u,
  );
  ctx.textAlign = "left";

  ctx.restore();

  ctx.fillStyle = "#fffaf0";
  ctx.font = `700 22px ${mono}`;
  ctx.textAlign = "center";
  ctx.fillText(`PULLED ON POSTQUEST · BUILD LEAGUE S07 · ${tier.toUpperCase()}`, 540, 1290);
  if (options.qr) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(options.qr, 888, 1160, 166, 166);
  }
  return canvas.toDataURL("image/png");
}

/** The Season card: a holo summary of every moment in a full set. */
export async function drawSeasonImage(
  card: HTMLElement,
  entries: { idea: Idea; tier: Tier; story: string }[],
  handle: string,
) {
  const svgs = Array.from(card.querySelectorAll<SVGSVGElement>("svg.riso-ink"));
  const [sketches] = await Promise.all([
    Promise.all(svgs.map((svg) => sketch(svg, ink, "#fff8e8"))),
    document.fonts.load(`800 60px ${display}`),
    document.fonts.load(`600 30px ${display}`),
    document.fonts.load(`700 20px ${mono}`),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#2f46f5";
  ctx.fillRect(0, 0, 1080, 1350);
  for (let i = 0; i <= 1080; i += 30) {
    ctx.fillStyle = i % 150 === 0 ? "#ffffff3d" : "#ffffff1c";
    ctx.fillRect(i, 0, i % 150 === 0 ? 2 : 1, 1350);
  }
  for (let j = 0; j <= 1350; j += 30) {
    ctx.fillStyle = j % 150 === 0 ? "#ffffff3d" : "#ffffff1c";
    ctx.fillRect(0, j, 1080, j % 150 === 0 ? 2 : 1);
  }

  const W = 720;
  const u = W / 100;
  const H = 140 * u;
  const p = 4 * u;
  ctx.save();
  ctx.translate(180, 112);
  ctx.shadowColor = "#05082f88";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 34;
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 4.5 * u);
  const holo = ctx.createLinearGradient(0, 0, W, H);
  ["#ffb3d6", "#aeefff", "#fff3a6", "#cdbaff", "#b2ffd6", "#ffb3d6"].forEach((c, i) =>
    holo.addColorStop(i / 5, c),
  );
  ctx.fillStyle = holo;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 0.7 * u;
  ctx.strokeStyle = ink;
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = `800 ${7.2 * u}px ${display}`;
  ctx.fontStretch = "condensed";
  ctx.fillText("FULL SET", p + 0.6 * u, p + 7.6 * u);
  ctx.fontStretch = "normal";
  ctx.textAlign = "right";
  ctx.font = `700 ${3.4 * u}px ${mono}`;
  ctx.fillText("S07 ★", W - p - 0.6 * u, p + 7 * u);
  ctx.textAlign = "left";

  // Eight mini tiles, one per moment.
  const ay = p + 11 * u;
  const aw = W - 2 * p;
  const ah = 52 * u;
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.roundRect(p, ay, aw, ah, 2.2 * u);
  ctx.fill();
  ctx.lineWidth = 0.6 * u;
  ctx.stroke();
  const gap = 2 * u;
  const tw = (aw - 5 * gap) / 4;
  const th = (ah - 3 * gap) / 2;
  entries.forEach(({ idea, tier }, i) => {
    const x = p + gap + (i % 4) * (tw + gap);
    const y = ay + gap + Math.floor(i / 4) * (th + gap);
    ctx.beginPath();
    ctx.roundRect(x, y, tw, th, 1.4 * u);
    ctx.fillStyle = tier === "Legendary" ? "#f3c04a" : looks[idea.id].color;
    ctx.fill();
    ctx.lineWidth = 0.4 * u;
    ctx.stroke();
    const size = Math.min(tw, th) * 0.62;
    if (sketches[i])
      ctx.drawImage(sketches[i], x + (tw - size) / 2, y + (th - size) / 2 - 1.2 * u, size, size);
    ctx.fillStyle = ink;
    ctx.font = `700 ${2.6 * u}px ${mono}`;
    ctx.fillText(`${cardNumber(idea.id)} ${glyphs[tier]}`, x + 1.4 * u, y + th - 1.6 * u);
  });

  const ty = ay + ah + 2 * u;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.roundRect(p, ty, aw, 6.4 * u, 1.2 * u);
  ctx.fill();
  ctx.fillStyle = paper;
  ctx.font = `700 ${2.9 * u}px ${mono}`;
  ctx.fillText("SEASON CARD", p + 2.4 * u, ty + 4.3 * u);
  ctx.textAlign = "right";
  ctx.fillText("8/08 COLLECTED", W - p - 2.4 * u, ty + 4.3 * u);
  ctx.textAlign = "left";

  const by = ty + 8.4 * u;
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.roundRect(p, by, aw, 117 * u - by + 15 * u, 1.6 * u);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.font = `600 ${4 * u}px ${display}`;
  let line = by + 6.5 * u;
  for (const entry of [entries[0], entries[entries.length - 1]]) {
    const lines = wrap(ctx, `${entry.idea.title} · ${entry.story}`, aw - 6 * u);
    for (const [i, text] of lines.slice(0, 3).entries()) {
      const shown = i === 2 && lines.length > 3 ? text + "…" : text;
      ctx.fillText(shown, p + 3 * u, line, aw - 6 * u);
      line += 4.8 * u;
    }
    line += 2 * u;
  }
  const counts = tiers
    .map((tier) => [tier, entries.filter((entry) => entry.tier === tier).length] as const)
    .filter(([, count]) => count > 0)
    .reverse()
    .map(([tier, count]) => `${count} ${tier}`)
    .join(" · ");
  ctx.font = `700 ${3 * u}px ${mono}`;
  ctx.fillStyle = "#5d574d";
  ctx.fillText(counts.toUpperCase(), p + 3 * u, line + 2 * u, aw - 6 * u);

  ctx.fillStyle = ink;
  ctx.font = `700 ${2.7 * u}px ${mono}`;
  ctx.fillText(handle.trim() || "Hackathon builder", p + 0.6 * u, 134.6 * u, 50 * u);
  ctx.textAlign = "right";
  ctx.fillText("#BuildInPublic", W - p - 0.6 * u, 134.6 * u);
  ctx.restore();

  ctx.fillStyle = "#fffaf0";
  ctx.font = `700 22px ${mono}`;
  ctx.textAlign = "center";
  ctx.fillText("FULL SET ON POSTQUEST · BUILD LEAGUE S07", 540, 1290);
  return canvas.toDataURL("image/png");
}
