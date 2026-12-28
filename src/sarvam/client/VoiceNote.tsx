"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Upload, Trash2 } from "lucide-react";

function stop(recorder: MediaRecorder | null) {
  if (!recorder) return;
  if (recorder.state !== "inactive") recorder.stop();
  recorder.stream.getTracks().forEach((track) => track.stop());
}

function Clip({ file, remove, tooLong }: { file: File; remove: () => void; tooLong: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const source = URL.createObjectURL(file);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [file]);
  return (
    <div className="sv-row">
      {url && (
        <audio
          aria-label="Review your voice note"
          src={url}
          onLoadedMetadata={(event) => {
            const duration = event.currentTarget.duration;
            if (Number.isFinite(duration) && duration > 30) tooLong();
          }}
          controls
        />
      )}
      <button type="button" aria-label="Discard voice note" onClick={remove}>
        <Trash2 size={16} />
      </button>
    </div>
  );
}

export function VoiceNote({
  send,
  busy,
}: {
  send: (tool: "dictate" | "english", file: File) => void;
  busy: boolean;
}) {
  const [clip, setClip] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const active = useRef<MediaRecorder | null>(null);
  const mounted = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearInterval(timer.current);
      stop(active.current);
    };
  }, []);

  function choose(file?: File) {
    if (!file) return;
    if (!file.size || file.size > 1_800_000) {
      setError("Use a non-empty clip under 1.8 MB.");
      return;
    }
    setError("");
    setClip(file);
  }

  async function record() {
    setWaiting(true);
    setError("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 64000 });
      active.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((track) => track.stop());
        clearInterval(timer.current);
        active.current = null;
        if (!mounted.current) return;
        setRecording(false);
        choose(new File(chunks, "voice-note", { type: recorder.mimeType || chunks[0]?.type }));
      };
      recorder.start();
      setRecording(true);
      setSeconds(0);
      const start = Date.now();
      timer.current = window.setInterval(() => {
        const time = Math.floor((Date.now() - start) / 1000);
        setSeconds(time);
        if (time >= 28) stop(recorder);
      }, 250);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (mounted.current) setError("Microphone unavailable. Allow access or choose an audio file.");
    } finally {
      if (mounted.current) setWaiting(false);
    }
  }

  return (
    <div className="sv-voice">
      <p>
        Record up to 28 seconds or choose a clip up to 30 seconds. Review it here before sending it to Sarvam.
      </p>
      {!clip ? (
        <div className="sv-row">
          <button
            type="button"
            className="sv-primary"
            disabled={waiting || busy}
            onClick={() => (recording ? stop(active.current) : record())}
          >
            {recording ? (
              <>
                <Square size={14} fill="currentColor" /> Stop · {seconds}s
              </>
            ) : (
              <>
                <Mic size={16} />
                {waiting ? "Waiting for mic…" : "Record"}
              </>
            )}
          </button>
          {!recording && !waiting && (
            <label className="sv-btn">
              <Upload size={16} /> Audio file
              <input
                type="file"
                className="sr-only"
                disabled={busy}
                accept="audio/webm,audio/mp4,audio/x-m4a,audio/wav,audio/mpeg,audio/ogg,audio/aac"
                onChange={(event) => {
                  choose(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      ) : (
        <>
          <Clip
            file={clip}
            remove={() => setClip(null)}
            tooLong={() => {
              setClip(null);
              setError("Choose a clip of 30 seconds or less.");
            }}
          />
          <div className="sv-row">
            <button type="button" disabled={busy} onClick={() => send("dictate", clip)}>
              Clean up · Dictate
            </button>
            <button type="button" disabled={busy} onClick={() => send("english", clip)}>
              To English · Saaras
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="sv-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
