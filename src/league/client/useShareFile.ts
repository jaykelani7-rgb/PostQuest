"use client";

import { useEffect, useState } from "react";
import { canShareFiles, dataUrlToFile } from "./device";

/** Prepare the PNG before the tap so the native dialog opens during user activation. */
export function useShareFile(render: () => Promise<string>, filename: string, ready: boolean) {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    setFile(null);
    if (!ready || !canShareFiles()) return;
    let active = true;
    render()
      .then((url) => {
        if (active) setFile(dataUrlToFile(url, filename));
      })
      .catch(() => {
        // Keep download and copy available when this device cannot prepare a share.
      });
    return () => {
      active = false;
    };
  }, [ready, render, filename]);
  return file;
}
