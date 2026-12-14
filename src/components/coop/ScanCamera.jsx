import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";

const RESCAN_DELAY = 4000;

export default function ScanCamera({ onCode, busy }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const runningRef = useRef(false);
  const seenRef = useRef({ code: "", at: 0 });
  const handlerRef = useRef(onCode);
  const busyRef = useRef(busy);

  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    handlerRef.current = onCode;
    busyRef.current = busy;
  }, [onCode, busy]);

  const stop = useCallback(() => {
    runningRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    const stream = streamRef.current;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }, []);

  const start = useCallback(async () => {
    setError("");
    if (typeof window === "undefined") return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open the camera. Type the member ID instead.");
      return;
    }
    if (!("BarcodeDetector" in window)) {
      setError("This browser cannot read QR codes. Type the member ID instead, or open this page in Chrome on Android.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      runningRef.current = true;
      setScanning(true);

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const tick = async () => {
        if (!runningRef.current) return;
        const video = videoRef.current;
        if (video && video.readyState >= 2 && !busyRef.current) {
          try {
            const codes = await detector.detect(video);
            const raw = codes[0]?.rawValue?.trim();
            if (raw) {
              const now = Date.now();
              const repeat = raw === seenRef.current.code && now - seenRef.current.at < RESCAN_DELAY;
              if (!repeat) {
                seenRef.current = { code: raw, at: now };
                navigator.vibrate?.(60);
                handlerRef.current?.(raw);
              }
            }
          } catch {
            /* frame not ready yet */
          }
        }
        if (runningRef.current) timerRef.current = setTimeout(tick, 250);
      };
      tick();
    } catch (err) {
      setError(
        err?.name === "NotAllowedError"
          ? "Camera access was blocked. Allow the camera in your browser, or type the member ID."
          : "The camera could not be opened. Type the member ID instead."
      );
      stop();
    }
  }, [stop]);

  useEffect(() => {
    start();
    return () => stop();
  }, [start, stop]);

  return (
    <div className="coop-card overflow-hidden">
      <div className="relative bg-foreground/90">
        <video ref={videoRef} playsInline muted autoPlay className="aspect-square w-full object-cover" />
        {scanning ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="h-2/3 w-2/3 rounded-3xl border-2 border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        ) : null}
        {scanning ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/50 px-3 py-2 text-center text-[11px] font-medium text-white">
            <ScanLine className="h-3.5 w-3.5 shrink-0" /> Hold the member's QR inside the frame
          </div>
        ) : null}
        {busy ? (
          <div className="absolute inset-0 grid place-items-center bg-black/55 text-sm font-semibold text-white">
            Identifying member…
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-xs text-muted-foreground">
          {scanning ? "Ready — the next member is read automatically." : "Camera is off."}
        </p>
        {scanning ? (
          <Button size="sm" variant="outline" onClick={stop}>
            <CameraOff className="mr-1.5 h-3.5 w-3.5" /> Stop
          </Button>
        ) : (
          <Button size="sm" onClick={start}>
            <Camera className="mr-1.5 h-3.5 w-3.5" /> Start camera
          </Button>
        )}
      </div>

      {error ? <p className="px-4 pb-3 text-xs text-destructive">{error}</p> : null}
    </div>
  );
}