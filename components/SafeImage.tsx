"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";

// Self-healing image with an honest loading state (Krrish's spec,
// 2026-11-29). A record screenshot on a slow phone connection can take
// seconds to arrive, and a frame that just sits empty reads as broken.
// So, inside the image's own frame:
// - while the image is on its way, a spinner turns at the centre;
// - if six seconds pass and it still has not arrived, a line appears
//   with a Retry button that re-requests THIS image — nobody should
//   have to reload the whole page for one picture;
// - if the load fails outright, the same prompt stays up with the
//   failure stated plainly.
//
// Underneath, the self-healing ladder still runs: a failed load is
// retried twice with a short backoff (a fresh query defeats a cached
// failure) before the failure is declared. Only a source that is
// itself unreachable leaves the prompt standing.
//
// Quality rule (Krrish's standing instruction, 2026-11-28): ZERO
// compromise on record images. What is displayed IS the original —
// the exact bytes that were uploaded to the database or that live at
// the pasted URL — with no image optimizer in between: no re-encode,
// no quality dial, no resize. (An earlier build served quality-90
// optimizer copies of every screenshot; Krrish retired that rule —
// "0% compromise" — the same night.) Non-record artwork (the hero)
// does not come through this component and keeps its optimization.

const SLOW_MS = 6000;

type SafeImageProps = ImageProps & {
  // Tiny frames (the 80px search-dropdown thumb) get the spinner and a
  // compact retry on failure, without the full slow-load line.
  minimal?: boolean;
};

export default function SafeImage({
  src,
  onError,
  onLoad,
  fill,
  minimal = false,
  ...rest
}: SafeImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // One step of the self-healing ladder, shared by the error event and
  // the already-settled check below.
  const advanceLadder = () => {
    if (attempt < 3) {
      timer.current = window.setTimeout(
        () => setAttempt((a) => a + 1),
        500 * (attempt + 1),
      );
    } else {
      setFailed(true);
    }
  };

  // A different record reusing this mounted component starts fresh.
  useEffect(() => {
    setAttempt(0);
    setLoaded(false);
    setSlow(false);
    setFailed(false);
  }, [src]);

  // The slow-load clock: six seconds without an image earns the
  // visitor an explanation and a way out. Any state change that means
  // "a new wait has begun" (new source, ladder step, manual retry)
  // restarts it; a finished or failed load cancels it.
  useEffect(() => {
    if (loaded || failed) return;
    const t = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [src, attempt, nonce, loaded, failed]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  if (typeof src !== "string") {
    return <Image src={src} onError={onError} unoptimized fill={fill} {...rest} />;
  }

  const attemptSrc =
    attempt > 0
      ? `${src}${src.includes("?") ? "&" : "?"}synretry=${attempt}`
      : nonce > 0
        ? `${src}${src.includes("?") ? "&" : "?"}synretry=m${nonce}`
        : src;

  // An image that finished (or failed) before hydration never fires
  // load/error for the handlers attached here — the spinner would sit
  // over an already-arrived picture forever. Read the settled state
  // off the element itself whenever the source changes.
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !img.complete) return;
    if (img.naturalWidth > 0) setLoaded(true);
    else advanceLadder();
    // advanceLadder is re-created per render; the settled check must
    // run once per new source, not per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptSrc]);

  const retry = (e: React.MouseEvent) => {
    // This control sits inside cards and buttons that navigate — a
    // retry tap must never trigger them.
    e.preventDefault();
    e.stopPropagation();
    setFailed(false);
    setSlow(false);
    setLoaded(false);
    setAttempt(0);
    setNonce((n) => n + 1);
  };

  return (
    <span
      className={
        fill ? "relative block h-full w-full" : "relative inline-block shrink-0"
      }
    >
      <Image
        ref={imgRef}
        src={attemptSrc}
        unoptimized
        fill={fill}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        onError={(e) => {
          onError?.(e);
          advanceLadder();
        }}
        {...rest}
      />
      {!loaded && (
        <span
          role="status"
          aria-label={failed ? "Image failed to load" : "Loading image"}
          className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#0b0b0d]/60 px-2 text-center"
        >
          {!failed &&
            (minimal ? (
              <span
                aria-hidden
                className="h-4 w-4 animate-spin rounded-full border border-white/15 border-t-brand"
              />
            ) : (
              <span
                aria-hidden
                className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-brand"
              />
            ))}
          {(slow || failed) &&
            (minimal ? (
              failed && (
                <button
                  type="button"
                  onClick={retry}
                  aria-label="Retry loading this image"
                  className="pointer-events-auto border border-linestrong bg-black/50 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-ink transition hover:border-brand hover:text-brand"
                >
                  Retry
                </button>
              )
            ) : (
              <>
                <span className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.18em] text-ink/75 sm:text-[11px]">
                  {failed
                    ? "Couldn't load this image"
                    : "Taking longer than usual"}
                </span>
                <button
                  type="button"
                  onClick={retry}
                  aria-label="Retry loading this image"
                  className="pointer-events-auto border border-linestrong bg-black/50 px-3.5 py-1.5 font-condensed text-xs font-semibold uppercase tracking-wider text-ink transition hover:border-brand hover:text-brand"
                >
                  Retry
                </button>
              </>
            ))}
        </span>
      )}
    </span>
  );
}
