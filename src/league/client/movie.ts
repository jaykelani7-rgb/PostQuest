import { requestTool } from "@/sarvam/client/useTool";
import type { Idea } from "../domain/ideas";
import type { Tier, Draft } from "../domain/rarity";
import { quests } from "../domain/quests";
import { drawCardImage } from "./cardImage";

export type Chapter = {
  idea: Idea;
  draft: Draft;
  tier: Tier;
  line: string;
  picture?: string;
  before?: string;
};
export type Reel = { project: string; credit: string; chapters: Chapter[] };
const ink = "#171614",
  paper = "#fffaf0",
  blue = "#2f46f5",
  lime = "#c8f24f",
  orange = "#ff6340";
const colors = [lime, orange, "#ffb3da", "#ffda55", "#8edbee", "#ffaa62", "#cab7ff", "#65e5b2"];
const fps = 24;
const sampleRate = 48000;
type Brush = CanvasRenderingContext2D;
type Scene = Chapter & { image: HTMLImageElement; audio?: AudioBuffer; duration: number };

async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
function rect(c: Brush, x: number, y: number, w: number, h: number, fill: string, r = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function label(
  c: Brush,
  s: string,
  x: number,
  y: number,
  size: number,
  color = ink,
  limit = 634,
  mono = false,
) {
  c.fillStyle = color;
  c.textAlign = "center";
  c.font = mono
    ? "700 " + size + 'px "Space Mono",monospace'
    : "800 " + size + 'px "Bricolage Grotesque Variable",sans-serif';
  c.fillText(s, x, y, limit);
}
function caption(c: Brush, text: string) {
  const words = text.trim().split(/\s+/);
  let lines: string[] = [],
    size = 45;
  for (; size >= 22; size -= 2) {
    c.font = "700 " + size + 'px "Bricolage Grotesque Variable",sans-serif';
    lines = [""];
    for (const word of words) {
      const n = lines.length - 1;
      const next = (lines[n] + " " + word).trim();
      if (lines[n] && c.measureText(next).width > 602) lines.push(word);
      else lines[n] = next;
    }
    if (lines.length * size * 1.25 < 190) break;
  }
  const leading = size * 1.26;
  lines.forEach((s, i) =>
    label(c, s, 360, 1094 + (i - (lines.length - 1) * 0.5) * leading + size * 0.3, size, paper, 608),
  );
}
function star(c: Brush, x: number, y: number, r: number, t: number, fill: string) {
  c.save();
  c.translate(x, y);
  c.rotate(t);
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      d = i % 2 ? r * 0.69 : r;
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
  c.fill();
  c.lineWidth = 4;
  c.strokeStyle = ink;
  c.stroke();
  c.restore();
}
function grid(c: Brush, t: number) {
  rect(c, 0, 0, 720, 1280, blue);
  for (let i = -1; i < 34; i++) {
    rect(c, i * 44 + ((t * 14) % 44), 0, 1, 1280, "#ffffff28");
    rect(c, 0, i * 44 + ((t * 10) % 44), 720, 1, "#ffffff28");
  }
}
function intro(c: Brush, reel: Reel, t: number) {
  grid(c, t);
  label(c, "POSTQUEST     /     S07", 360, 115, 26, lime, 600, true);
  label(c, reel.project, 360, 244, 93, paper);
  c.save();
  c.translate(360, 658 + 10 * Math.sin(t * 4));
  c.rotate(-0.1 + 0.05 * Math.sin(t * 3));
  const rip = Math.max(0, (t - 1.55) * 2.1) ** 2;
  c.translate(0, rip * 442);
  rect(c, -210, -266, 446, 608, ink, 18);
  rect(c, -225, -286, 446, 608, lime, 16);
  for (let i = 0; i < 17; i++) rect(c, -224 + i * 26, 259, 10, 54, "#0a0b0c25");
  rect(c, -221, -194, 440, 360, ink);
  label(c, "BUILD", 0, -67, 118, paper, 392);
  label(c, "LEAGUE", 0, 36, 112, lime, 392);
  label(c, "THE RECAP", 0, 123, 38, paper, 402, true);
  label(c, reel.chapters.length + " CARDS   /   ONE BUILD", 0, 229, 23, ink, 380, true);
  c.setLineDash([12, 7]);
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-220, -231);
  c.lineTo(215, -231);
  c.stroke();
  c.setLineDash([]);
  rect(c, -227 + rip * 560, -308 - rip * 750, 450, 72, lime, 10);
  label(c, "OPEN HERE   >>>", rip * 560, -263 - rip * 750, 22, ink, 345, true);
  star(c, 189, 158, 87, t * 0.55, orange);
  label(c, "S07", 189, 170, 37, ink, 110, true);
  c.restore();
  label(c, reel.credit, 360, 1172, 33, paper);
}
function moment(c: Brush, scene: Scene, index: number, count: number, elapsed: number, global: number) {
  const u = elapsed / scene.duration,
    enter = Math.max(0, 1 - elapsed / 0.42) ** 3,
    leave = Math.max(0, 1 - (scene.duration - elapsed) / 0.26) ** 2;
  const accent = colors[index % colors.length];
  grid(c, global);
  label(
    c,
    "POSTQUEST   /   " + String(index + 1).padStart(2, "0") + " OF " + String(count).padStart(2, "0"),
    360,
    77,
    24,
    paper,
    615,
    true,
  );
  rect(c, 40, 114, 640, 89, ink, 15);
  label(c, quests[scene.idea.id].title.toUpperCase(), 360, 177, 59, accent, 578);
  star(c, 50, 375, 126, global * 0.42, accent);
  star(c, 687, 787, 150, -global * 0.5, accent);
  c.save();
  c.translate(360 + enter * 740 - leave * 750, 582 + enter * 138 - 54 * leave);
  c.rotate((index % 2 ? 1 : -1) * (0.067 - 0.116 * u) + enter * 0.24 - leave * 0.24);
  const scale = 0.975 + 0.055 * u;
  c.scale(scale, scale);
  // Crop the cutting mat around the actual exported card. The riso frame remains visible.
  rect(c, -229, -322, 486, 676, ink, 23);
  c.drawImage(scene.image, 170, 100, 740, 1030, -243, -338, 486, 676);
  c.restore();
  rect(c, 34, 964, 652, 253, ink, 28);
  rect(c, 212, 938, 296, 51, accent, 12);
  label(c, scene.tier.toUpperCase() + " PULL", 360, 973, 25, ink, 268, true);
  caption(c, scene.line);
  const w = 642 / count;
  for (let i = 0; i < count; i++) {
    rect(c, 39 + i * w, 1242, w - 6, 8, "#ffffff60", 3);
    if (i <= index) rect(c, 39 + i * w, 1242, Math.max(0.01, (w - 6) * (i < index ? 1 : u)), 8, lime, 3);
  }
}
function outro(c: Brush, reel: Reel, scenes: Scene[], t: number) {
  grid(c, t);
  label(c, "BUILT BY", 360, 99, 28, lime, 600, true);
  label(c, reel.credit, 360, 196, 64, paper);
  const cols = scenes.length > 4 ? 3 : 2;
  const w = cols === 3 ? 172 : 211;
  const rows = Math.ceil(scenes.length / cols);
  scenes.forEach((s, i) => {
    const row = Math.floor(i / cols),
      n = Math.min(cols, scenes.length - row * cols);
    const y = 620 + (row - (rows - 1) / 2) * (w * 1.39 + 13);
    c.save();
    c.translate(
      360 + ((i % cols) - (n - 1) / 2) * (w + 20),
      y + Math.max(0, 1 - (t - i * 0.08) * 2) ** 3 * 1090,
    );
    c.rotate((i % 2 ? 1 : -1) * 0.05);
    c.drawImage(s.image, 170, 100, 740, 1030, -w / 2, -w * 0.69, w, w * 1.38);
    c.restore();
  });
  const gold = scenes.filter((s) => s.tier === "Legendary").length;
  rect(c, 32, 1045, 656, 164, lime, 18);
  label(c, scenes.length + " CARDS   /   " + gold + " LEGENDARY", 360, 1104, 27, ink, 588, true);
  label(c, reel.project, 360, 1173, 52, ink, 588);
}

export async function renderMovie(
  reel: Reel,
  language: string,
  voice: boolean,
  progress: (text: string) => void,
  signal: AbortSignal,
) {
  const {
    Output,
    Mp4OutputFormat,
    WebMOutputFormat,
    BufferTarget,
    CanvasSource,
    AudioBufferSource,
    canEncodeVideo,
    canEncodeAudio,
  } = await import("mediabunny");
  const size = { width: 720, height: 1280 };
  const audioOptions = { numberOfChannels: 1, sampleRate };
  const mp4 = (await canEncodeVideo("avc", size)) && (!voice || (await canEncodeAudio("aac", audioOptions)));
  if (
    !mp4 &&
    (!(await canEncodeVideo("vp9", size)) || (voice && !(await canEncodeAudio("opus", audioOptions))))
  )
    throw new Error("Video encoding needs a recent browser on HTTPS or localhost.");
  const frames = document.createElement("canvas");
  Object.assign(frames, size);
  const c = frames.getContext("2d", { alpha: false })!;
  const scenes: Scene[] = [];
  const decoder = voice ? new OfflineAudioContext(1, 1, sampleRate) : null;
  for (const row of reel.chapters) {
    signal.throwIfAborted();
    progress("Preparing " + quests[row.idea.id].title + "…");
    const el = document.querySelector<HTMLElement>('[data-pack-id="' + row.idea.id + '"] .tcard');
    if (!el) throw new Error("Reopen the binder to load your cards.");
    const image = await load(
      await drawCardImage(el, row.idea, row.draft, reel.credit, row.tier, row.picture, undefined, {
        before: row.before,
      }),
    );
    let audio: AudioBuffer | undefined;
    if (decoder) {
      const reply = await requestTool("speak", { text: row.line, language }, signal);
      if (reply.kind !== "audio") throw new Error("Narration unavailable.");
      const bytes = Uint8Array.from(atob(reply.mp3), (ch) => ch.charCodeAt(0));
      const clip = await decoder.decodeAudioData(bytes.buffer);
      // Remove only the quiet padding added around MP3 speech, preserving a short tail.
      const samples = clip.getChannelData(0);
      let first = 0,
        last = samples.length;
      while (first < last && Math.abs(samples[first]) < 0.001) first++;
      while (last > first && Math.abs(samples[last - 1]) < 0.001) last--;
      if (last <= first) throw new Error("The narrator returned a silent clip. Please retry.");
      const speech = samples.subarray(Math.max(0, first - 2400), last + 4800);
      audio = decoder.createBuffer(1, speech.length, sampleRate);
      audio.copyToChannel(speech, 0);
    }
    scenes.push({ ...row, image, audio, duration: Math.max(2.5, (audio?.duration || 0) + 0.52) });
  }
  const raw = scenes.reduce((s, x) => s + x.duration, 0);
  // Fit borderline scripts without dropping a word. Reject unusually long custom text.
  const rate = Math.max(1, raw / 38);
  if (rate > 1.15) throw new Error("Narration runs too long. Try 4–6 words per caption, then render again.");
  for (const scene of scenes) scene.duration /= rate;
  const extra = Math.max(0, (Math.min(32, scenes.length * 5) - raw) / scenes.length);
  for (const scene of scenes) scene.duration = Math.ceil((scene.duration + extra) * fps) / fps;
  const introTime = 2.25;
  const end = introTime + scenes.reduce((s, x) => s + x.duration, 0);
  const length = Math.round((end + 3) * fps);
  const target = new BufferTarget();
  const output = new Output({
    format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target,
  });
  const video = new CanvasSource(frames, {
    codec: mp4 ? "avc" : "vp9",
    bitrate: 3600000,
    keyFrameInterval: 2,
  });
  output.addVideoTrack(video, { frameRate: fps });
  const audio = voice ? new AudioBufferSource({ codec: mp4 ? "aac" : "opus", bitrate: 96000 }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();
  try {
    if (audio) {
      const mixer = new OfflineAudioContext(1, (length * sampleRate) / fps, sampleRate);
      let t = introTime;
      for (const scene of scenes) {
        if (scene.audio) {
          const source = mixer.createBufferSource();
          source.buffer = scene.audio;
          source.playbackRate.value = rate;
          source.connect(mixer.destination);
          source.start(t + 0.24);
        }
        t += scene.duration;
      }
      await audio.add(await mixer.startRendering());
      audio.close();
    }
    for (let f = 0; f < length; f++) {
      signal.throwIfAborted();
      const t = f / fps;
      if (t < introTime) intro(c, reel, t);
      else if (t >= end - 0.001) outro(c, reel, scenes, t - end);
      else {
        let elapsed = t - introTime,
          index = 0;
        while (index < scenes.length - 1 && elapsed >= scenes[index].duration) {
          elapsed -= scenes[index].duration;
          index++;
        }
        moment(c, scenes[index], index, scenes.length, elapsed, t);
      }
      if (f % 12 === 0) {
        progress("Rendering " + Math.round((f / length) * 100) + "%");
        await new Promise((r) => setTimeout(r, 0));
      }
      await video.add(t, 1 / fps);
    }
    video.close();
    await output.finalize();
    return new Blob([target.buffer!], { type: mp4 ? "video/mp4" : "video/webm" });
  } catch (e) {
    if (output.state === "started") await output.cancel();
    throw e;
  }
}
