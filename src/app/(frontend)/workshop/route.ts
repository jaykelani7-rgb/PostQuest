import { WorkshopError, pollJob, startDocument, startDub, ticket } from "@/sarvam/server/workshop";

const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
let hour = 0,
  seconds = 0,
  docs = 0,
  requests = 0;
const pending = new Map<string, Promise<unknown>>();
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    ![process.env.NEXT_PUBLIC_SITE_URL, new URL(request.url).origin].includes(origin) ||
    request.headers.get("x-postquest") !== "studio"
  )
    return json({ error: "Open PostQuest to use this feature." }, 403);
  if (hour !== Math.floor(Date.now() / 3600000)) {
    hour = Math.floor(Date.now() / 3600000);
    seconds = docs = requests = 0;
  }
  if (++requests > 2500) return json({ error: "The studio is at its hourly limit." }, 429);
  const length = Number(request.headers.get("content-length"));
  if (!length || length > 24010000) return json({ error: "Choose a smaller file." }, 413);
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data"))
    return json({ error: "Expected a file or job reference." }, 415);
  if (!process.env.PAYLOAD_SECRET || !process.env.SARVAM_API_KEY?.trim())
    return json({ error: "The studio needs server credentials." }, 503);
  const form = await request.formData().catch(() => null);
  if (!form) return json({ error: "Invalid upload." }, 400);
  const secret = process.env.PAYLOAD_SECRET!;
  try {
    const job = String(form.get("ticket") || "");
    if (job) {
      if (job.length > 400) throw new WorkshopError("Invalid job.");
      let task = pending.get(job);
      if (!task) {
        task = pollJob(job, secret);
        pending.set(job, task);
        const clear = () => pending.delete(job);
        task.then(
          (result) => setTimeout(clear, (result as { rules?: unknown }).rules ? 600000 : 2500),
          clear,
        );
      }
      return json(await task);
    }
    const kind = form.get("kind"),
      file = form.get("file"),
      source = String(form.get("language"));
    if (
      !(file instanceof File) ||
      !file.size ||
      file.size > 24000000 ||
      !(kind === "dub" || kind === "rules")
    )
      throw new WorkshopError("Choose a valid file first.");
    if (kind === "dub" && form.get("voice") === "own" && form.get("consent") !== "yes")
      throw new WorkshopError("Confirm your consent before using your own voice.");
    if (kind === "rules" && ++docs > 12)
      throw new WorkshopError("The hourly document limit has been reached.");
    const id =
      kind === "rules"
        ? await startDocument(file, source)
        : await startDub(
            file,
            source,
            form.getAll("target").map(String),
            form.get("voice") === "own" && form.get("consent") === "yes",
            (cost) => {
              if (cost + seconds > 240)
                throw new WorkshopError(
                  "The studio has a four-minute hourly dubbing limit across languages. Try fewer languages or return later.",
                );
              seconds += cost;
            },
          );
    return json({ ticket: ticket(kind, id, secret) });
  } catch (e) {
    return json(
      {
        error:
          e instanceof WorkshopError
            ? e.message
            : "The service did not respond as expected. Retry in a moment.",
      },
      e instanceof WorkshopError ? 422 : 502,
    );
  }
}
