let minute = 0,
  issued = 0;
const json = (value: object, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET(request: Request) {
  const {
    SARVAM_VOICE_ORG_ID: org_id,
    SARVAM_VOICE_WORKSPACE_ID: workspace_id,
    SARVAM_VOICE_APP_ID: app_id,
    SARVAM_VOICE_API_KEY: key,
  } = process.env;
  const enabled = !!key && [org_id, workspace_id, app_id].every((id) => id && /^[-\w]{1,128}$/.test(id));
  const url = new URL(request.url);
  if (url.pathname === "/voice/config")
    return json(enabled ? { enabled, org_id, workspace_id, app_id } : { enabled });
  const path = "/orgs/" + org_id + "/workspaces/" + workspace_id + "/apps/" + app_id + "/url";
  if (!enabled || url.pathname !== "/voice" + path || url.search !== "?interaction_type=call")
    return json({}, 404);
  if (
    request.headers.get("x-postquest") !== "studio" ||
    request.headers.get("sec-fetch-site") !== "same-origin"
  )
    return json({}, 403);
  if (minute !== Math.floor(Date.now() / 60000)) {
    minute = Math.floor(Date.now() / 60000);
    issued = 0;
  }
  if (++issued > 4) return json({}, 429);
  try {
    const res = await fetch("https://apps.sarvam.ai/api/app-runtime" + path + "?interaction_type=call", {
      headers: { "X-API-Key": key! },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return json({}, 502);
    const { url, reference_id } = await res.json();
    if (typeof url === "string" && url.startsWith("wss://") && typeof reference_id === "string")
      return json({ url, reference_id });
  } catch {}
  return json({}, 502);
}
