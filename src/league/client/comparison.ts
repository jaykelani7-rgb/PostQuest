import { download } from "./device";

async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

// Side by side keeps the two complete frames in a single vision request.
export async function comparisonSheet(before: string, after: string) {
  const images = await Promise.all([load(before), load(after)]);
  const canvas = document.createElement("canvas");
  canvas.width = 1840;
  canvas.height = 520;
  const ctx = canvas.getContext("2d")!;
  images.forEach((image, i) => ctx.drawImage(image, 920 * i, 0, 920, 520));
  return canvas.toDataURL("image/jpeg", 0.87);
}

export async function saveReveal(before: string, after: string, filename: string) {
  const [{ GIFEncoder, quantize, applyPalette }, first, last] = await Promise.all([
    import("gifenc"),
    load(before),
    load(after),
  ]);
  const canvas = document.createElement("canvas");
  const width = (canvas.width = 540);
  const height = (canvas.height = 675);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const gif = GIFEncoder();
  for (let step = 0; step <= 12; step++) {
    context.drawImage(first, 0, 0, width, height);
    const edge = Math.round((width * step) / 12);
    context.save();
    context.beginPath();
    context.rect(0, 0, edge, height);
    context.clip();
    context.drawImage(last, 0, 0, width, height);
    context.restore();
    if (step && step < 12) {
      context.fillStyle = "#c8f24f";
      context.fillRect(edge - 2, 0, 4, height);
    }
    const pixels = context.getImageData(0, 0, width, height).data;
    const palette = quantize(pixels, 256);
    gif.writeFrame(applyPalette(pixels, palette), width, height, {
      palette,
      delay: step === 0 || step === 12 ? 1450 : 65,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  gif.finish();
  const url = URL.createObjectURL(new Blob([gif.bytes()], { type: "image/gif" }));
  download(url, filename + ".gif");
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
