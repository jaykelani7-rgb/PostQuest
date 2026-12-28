"use client";

import { useEffect, useRef, useState } from "react";
import type { Result, Tool } from "../server/service";

type ResponseState = { tool: Tool; result: Result };

export function useTool() {
  const controller = useRef<AbortController | null>(null);
  const [pending, setPending] = useState<Tool | null>(null);
  const [error, setError] = useState("");
  const [response, setResponse] = useState<ResponseState | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  function reset() {
    controller.current?.abort();
    controller.current = null;
    setPending(null);
    setResponse(null);
    setError("");
  }

  async function run(tool: Tool, fields: Record<string, string | File>) {
    reset();
    const current = new AbortController();
    controller.current = current;
    setPending(tool);
    try {
      const data = await requestTool(tool, fields, current.signal);
      if (current.signal.aborted) return;
      setResponse({ tool, result: data });
    } catch (err) {
      if (!current.signal.aborted)
        setError(err instanceof Error ? err.message : "Couldn’t connect to the studio.");
    } finally {
      if (controller.current === current) setPending(null);
    }
  }

  return { run, response, pending, error, reset };
}

export async function requestTool(
  tool: Tool,
  fields: Record<string, string | File>,
  signal?: AbortSignal,
): Promise<Result> {
  const form = new FormData();
  form.set("tool", tool);
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  const reply = await fetch("/sarvam", {
    method: "POST",
    headers: { "X-PostQuest": "studio" },
    body: form,
    signal,
  });
  const data = await reply.json();
  if (!reply.ok) throw new Error(data.error || "Sarvam is unavailable. Try again.");
  return data;
}
