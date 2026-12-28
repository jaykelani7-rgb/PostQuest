"use client";

import { useEffect, useRef, useState } from "react";

export default function useSounds() {
  const audio = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(false);

  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );

  function play(notes: number[] = [523, 784], enabled = sound) {
    if (!enabled || !window.AudioContext) return;
    const context = (audio.current ??= new AudioContext());
    if (context.state === "suspended") void context.resume();
    notes.forEach((frequency, i) => {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const time = context.currentTime + i * 0.075;
      tone.type = "triangle";
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0, time);
      volume.gain.linearRampToValueAtTime(0.12, time + 0.008);
      volume.gain.exponentialRampToValueAtTime(0.0001, time + 0.21);
      tone.connect(volume).connect(context.destination);
      tone.start(time);
      tone.stop(time + 0.22);
    });
  }

  function toggle() {
    play([523, 659, 784, 1047], !sound);
    setSound(!sound);
  }
  return { sound, toggle, play };
}
