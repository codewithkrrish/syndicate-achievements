"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";

// Self-healing image. A screenshot that fails once — a slow database
// read behind /api/images, a brief network reset on the visitor's
// phone — must not sit broken until someone refreshes by hand:
// browsers never retry a failed <img> on their own, which is exactly
// the "sometimes the picture is missing, refresh and it appears"
// behaviour this replaces.
//
// The ladder: request the source, retry twice with a short backoff
// (a fresh query defeats a cached failure), and keep the frame empty
// only if the source itself is unreachable.
//
// Quality rule (Krrish's standing instruction, 2026-11-28): ZERO
// compromise on record images. What is displayed IS the original —
// the exact bytes that were uploaded to the database or that live at
// the pasted URL — with no image optimizer in between: no re-encode,
// no quality dial, no resize. (An earlier build served quality-90
// optimizer copies of every screenshot; Krrish retired that rule —
// "0% compromise" — the same night.) Non-record artwork (the hero)
// does not come through this component and keeps its optimization.
export default function SafeImage({
  src,
  onError,
  ...rest
}: ImageProps) {
  const [attempt, setAttempt] = useState(0);
  const timer = useRef<number | null>(null);

  // A different record reusing this mounted component starts the
  // ladder from the top.
  useEffect(() => {
    setAttempt(0);
  }, [src]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  if (typeof src !== "string") {
    return <Image src={src} onError={onError} unoptimized {...rest} />;
  }

  const attemptSrc =
    attempt === 0
      ? src
      : `${src}${src.includes("?") ? "&" : "?"}synretry=${attempt}`;

  return (
    <Image
      src={attemptSrc}
      unoptimized
      onError={(e) => {
        onError?.(e);
        if (attempt < 3) {
          timer.current = window.setTimeout(
            () => setAttempt((a) => a + 1),
            500 * (attempt + 1),
          );
        }
      }}
      {...rest}
    />
  );
}
