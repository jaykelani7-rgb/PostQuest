import { runTool, ToolError } from "@/sarvam/server/service";

const reply = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

// Per-process ceiling on paid calls, including requests with no stable IP.
// Provider-side spending limits still apply across serverless instances.
let resetAt = 0;
let calls = 0;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  // Next can normalize a loopback host to localhost in request.url.
  const allowed = [url.origin, process.env.NEXT_PUBLIC_SITE_URL];
  if (process.env.NODE_ENV === "development") {
    allowed.push(`${url.protocol}//${request.headers.get("host")}`);
  }
  if (!origin || !allowed.includes(origin) || request.headers.get("x-postquest") !== "studio") {
    return reply({ error: "Open the studio on this site to use Sarvam." }, 403);
  }
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key)
    return reply(
      {
        error:
          "Sarvam is offline. Set SARVAM_API_KEY on the server to enable these tools. You can still write and share manually.",
      },
      503,
    );
  const length = Number(request.headers.get("content-length"));
  if (!length || length < 0 || length > 2_000_000)
    return reply({ error: "Use a file smaller than 1.8 MB." }, 413);
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data"))
    return reply({ error: "Expected form data." }, 415);
  const form = await request.formData().catch(() => null);
  if (!form) return reply({ error: "Couldn’t read that request." }, 400);
  if (Date.now() >= resetAt) {
    resetAt = Date.now() + 60_000;
    calls = 0;
  }
  if (++calls > 60) return reply({ error: "The studio is busy. Try again in a minute." }, 429);
  try {
    return reply(await runTool(form, key));
  } catch (error) {
    if (error instanceof ToolError) return reply({ error: error.message }, error.status);
    return reply({ error: "Couldn’t reach Sarvam. Your draft is unchanged." }, 502);
  }
}
