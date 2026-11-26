import jsQR from "jsqr";
import { useEffect, useRef, useState } from "react";
import { useProdT } from "../i18n";

type Problem = "denied" | "none" | "failed";

/**
 * Scans a QR code with the device's camera (the back one on a phone): each frame is drawn to a
 * canvas and read with jsQR, in the page. Nothing from the camera leaves the device. Calls
 * `onText` once with the first code read, then stops the camera.
 */
export default function QrScanner({
  onText,
  onCancel,
}: {
  onText: (text: string) => void;
  onCancel: () => void;
}) {
  const { t } = useProdT();
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const done = useRef(onText);
  done.current = onText;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
      if (stopped) return;
      const v = video.current;
      if (v && ctx && v.readyState >= v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        ctx.drawImage(v, 0, 0);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height, {
          inversionAttempts: "dontInvert",
        });
        if (code?.data) {
          stopped = true;
          for (const track of stream?.getTracks() ?? []) track.stop();
          done.current(code.data);
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem("none");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
      } catch (err) {
        const name = (err as { name?: string }).name;
        return setProblem(
          name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "none" : "failed",
        );
      }
      if (stopped || !video.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});
      frame = requestAnimationFrame(tick);
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const track of stream?.getTracks() ?? []) track.stop();
    };
  }, []);

  return (
    <div className="scanner">
      {problem ? (
        <p className="status status--error" role="alert">
          {t(`scan.problem.${problem}`)}
        </p>
      ) : (
        <>
          <video
            ref={video}
            className="scanner__video"
            muted
            playsInline
            aria-label={t("scan.view")}
          />
          <p className="hint" role="status">
            {t("scan.aim")}
          </p>
        </>
      )}
      <button type="button" className="bracketed" onClick={onCancel}>
        {t("scan.cancel")}
      </button>
    </div>
  );
}
