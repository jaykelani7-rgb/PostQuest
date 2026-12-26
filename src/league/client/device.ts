/** Browser-only helpers for pictures, sharing, reminders and haptics. */

export const artAspect = 920 / 520;

/** Crop a screenshot to the card's art window and compress it so it fits in local storage. */
export async function prepareScreenshot(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  const bitmap = await createImageBitmap(file);
  const width = 920;
  const height = 520;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const w = bitmap.width * scale;
  const h = bitmap.height * scale;
  // Screenshots usually carry the interesting part near the top, so crop from there.
  ctx.fillStyle = "#fbf7ee";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, (width - w) / 2, Math.min(0, (height - h) * 0.2), w, h);
  bitmap.close();
  // Use JPEG for consistent rendering in both Canvas and social previews.
  return canvas.toDataURL("image/jpeg", 0.86);
}

export function dataUrlToFile(url: string, name: string) {
  const [head, body] = url.split(",");
  const type = head.match(/data:(.*?);/)?.[1] ?? "image/png";
  const bytes = Uint8Array.from(atob(body), (char) => char.charCodeAt(0));
  const extension = type.split("/")[1] ?? "png";
  return new File([bytes], `${name}.${extension}`, { type });
}

export function download(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

export function canShareFiles() {
  if (typeof navigator === "undefined" || !navigator.share || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [new File(["png"], "card.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

/** Open the phone's share sheet with the card image attached. */
export async function shareImage(file: File, text: string, title: string) {
  try {
    await navigator.share({ files: [file], text, title });
    return "shared" as const;
  } catch (error) {
    return (error as Error).name === "AbortError" ? ("cancelled" as const) : ("failed" as const);
  }
}

const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escapeIcs = (text: string) => text.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");

/** A calendar reminder for the moment a sealed pack opens. */
export function reminderFile(options: { title: string; start: Date; description: string; url: string }) {
  const end = new Date(options.start.getTime() + 30 * 60_000);
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PostQuest//Build League//EN",
    "BEGIN:VEVENT",
    `UID:${stamp(options.start)}-${Math.random().toString(36).slice(2)}@postquest`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(options.start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeIcs(options.title)}`,
    `DESCRIPTION:${escapeIcs(options.description)}`,
    `URL:${options.url}`,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcs(options.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
}

export function haptic(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}

export function formatOpening(date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
