"use client";

import { QRCodeCanvas } from "qrcode.react";
import { Download } from "lucide-react";
import { useRef, type RefObject } from "react";
import { download } from "../client/device";

export function CardQR({ url, canvas }: { url: string; canvas?: RefObject<HTMLCanvasElement | null> }) {
  const own = useRef<HTMLCanvasElement>(null);
  const ref = canvas || own;
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  return (
    <div className="card-qr">
      <QRCodeCanvas ref={ref} size={400} value={url} marginSize={4} level="M" title="QR code for this card" />
      <div>
        <strong>Scan to open this card</strong>
        {local && <p>This link only works on this computer until you deploy.</p>}
        <button
          className="text-link"
          type="button"
          onClick={() => ref.current && download(ref.current.toDataURL(), "postquest-qr.png")}
        >
          <Download size={14} /> Save QR
        </button>
      </div>
    </div>
  );
}
