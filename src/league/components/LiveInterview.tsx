"use client";

import { useEffect, useRef, useState } from "react";
import type { ConversationAgent } from "@sarvam/voice-agents-sdk/browser";
import { requestTool } from "@/sarvam/client/useTool";
import type { Draft } from "../domain/rarity";

type Config = { org_id: string; workspace_id: string; app_id: string };
export function LiveInterview({
  judge,
  pack,
  question,
  review,
}: {
  judge: boolean;
  pack: string;
  question: string;
  review: (answers: Pick<Draft, "story" | "detail" | "question">) => void;
}) {
  const [config, configure] = useState<Config>();
  const [state, change] = useState("");
  const [text, edit] = useState("");
  const [error, warn] = useState("");
  const active = useRef<ConversationAgent | null>(null);
  const generation = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  function stop() {
    generation.current++;
    window.clearTimeout(timer.current);
    const agent = active.current;
    active.current = null;
    void agent?.stop().catch(() => {});
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch("/voice/config", { signal: controller.signal })
      .then((r) => r.json())
      .then(({ enabled, org_id, workspace_id, app_id }) => {
        if (enabled) configure({ org_id, workspace_id, app_id });
      })
      .catch(() => {});
    return () => {
      controller.abort();
      stop();
    };
  }, []);
  if (!config) return null;
  async function start() {
    if (!config) return;
    const current = ++generation.current;
    change("Connecting…");
    warn("");
    try {
      const { ConversationAgent, BrowserAudioInterface, InteractionType } =
        await import("@sarvam/voice-agents-sdk/browser");
      if (current !== generation.current) return;
      const agent = new ConversationAgent({
        apiKey: "",
        baseUrl: location.origin + "/voice/",
        customHeaders: { "X-PostQuest": "studio" },
        config: {
          ...config,
          user_identifier: crypto.randomUUID(),
          user_identifier_type: "custom",
          interaction_type: InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
          agent_variables: { pack, question, mode: judge ? "judge" : "interview" },
          initial_bot_message: question,
        },
        audioInterface: new BrowserAudioInterface(),
        transcriptCallback: async ({ role, content }) => {
          if (current === generation.current)
            edit((t) =>
              (t + (t ? "\n" : "") + (role === "user" ? "Builder" : "Packmaster") + ": " + content).slice(
                0,
                2900,
              ),
            );
        },
        endCallback: async () => {
          if (current === generation.current) {
            window.clearTimeout(timer.current);
            active.current = null;
            change("");
          }
        },
      });
      active.current = agent;
      await agent.start();
      if (current !== generation.current) {
        await agent.stop();
        return;
      }
      if (!(await agent.waitForConnect(12))) throw Error();
      if (current !== generation.current) return;
      change("Live");
      timer.current = window.setTimeout(() => {
        stop();
        change("");
      }, 120000);
    } catch {
      if (current === generation.current) {
        stop();
        change("");
        warn("Couldn’t start the call. Check microphone access or answer below.");
      }
    }
  }
  async function draft() {
    change("Drafting…");
    warn("");
    try {
      const result = await requestTool("interview", { turn: "3", text });
      if (result.kind === "draft")
        review({ story: result.story, detail: result.detail, question: result.question });
      else throw Error();
    } catch {
      warn("Review the transcript and retry.");
    } finally {
      change("");
    }
  }
  return (
    <div className="build-review">
      <p>
        Live Voice Agents · Up to 2 minutes. Starting a call streams your microphone to Sarvam. Keep sensitive
        details out.
      </p>
      {!state ? (
        <button type="button" onClick={start}>
          Start live interview
        </button>
      ) : (
        <button
          type="button"
          disabled={state === "Drafting…"}
          onClick={() => {
            stop();
            change("");
          }}
        >
          {state} · End call
        </button>
      )}
      {text && (
        <>
          <textarea
            aria-label="Call transcript"
            rows={5}
            readOnly={!!state}
            value={text}
            maxLength={2900}
            onChange={(e) => edit(e.target.value)}
          />
          <button type="button" disabled={!!state || !text.includes("Builder:")} onClick={draft}>
            Draft from transcript
          </button>
        </>
      )}
      {error && <p className="sv-error">{error}</p>}
    </div>
  );
}
