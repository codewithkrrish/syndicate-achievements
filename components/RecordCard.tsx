"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "./SafeImage";
import type { AchievementDTO } from "@/lib/types";
import { detailPath, formatDate, recordLabel, thumbnailOf } from "@/lib/format";

interface Props {
  achievement: AchievementDTO;
}

// One entry in The Record, laid out like the original static design,
// with one change of our own: a header band across the top carries the
// record's category + number and its date, so the number reads at a
// glance. Below it: thumbnail (decider screenshot) with result badge
// and score overlay, then the main column (title, card line, meta
// grid), then a right side column with the final-score block on top
// and the View match action at the bottom. The whole card is one link to the
// match's own page (/creators-record/001, /ordinary-record/001, ...) —
// one tap target, no nested interactive elements, and the address bar
// always shows the match's real, shareable URL.
export default function RecordCard({ achievement: a }: Props) {
  const thumb = thumbnailOf(a);
  const isWin = a.result === "WIN";
  // "Creators Record #002" -> name + number, so the header band can
  // set the number in brand red while the name stays white.
  const [labelName, labelNum] = recordLabel(a).split("#");
  const articleRef = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);

  // One observer, two jobs: fire the one-shot entrance effects (sheen
  // sweep, WIN badge pop) the first time the card arrives, and pause the
  // badge's pulse loop whenever the card is off-screen.
  useEffect(() => {
    const el = articleRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        el.classList.toggle("loop-offscreen", !entry.isIntersecting);
        if (entry.isIntersecting) setInView(true);
      },
      { rootMargin: "80px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <article
      ref={articleRef}
      className={`group sheen-host border border-line bg-raise transition duration-300 hover:-translate-y-[3px] hover:border-linestrong hover:shadow-[0_14px_34px_rgba(0,0,0,0.45)] active:translate-y-0${
        inView ? " card-inview" : ""
      }`}
    >
      <Link
        href={detailPath(a)}
        className="block w-full text-left"
        aria-label={`View ${recordLabel(a)} against ${a.opponent}`}
      >
        {/* Header band — the record's identity strip: category + number
            on the left, the match date on the right. It sits above the
            photo so the number is the first thing read on the card; the
            small kicker that used to sit under the thumbnail is gone —
            one label, one place. */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-card px-3.5 py-2 sm:px-[1.15rem] sm:py-2.5">
          <p className="flex min-w-0 items-center gap-2 font-condensed text-[0.92rem] font-bold uppercase leading-none tracking-[0.14em] sm:text-base">
            <span aria-hidden className="h-2 w-2 shrink-0 bg-brand" />
            <span className="truncate">
              {labelName.trim()}{" "}
              <span className="text-brand">#{labelNum}</span>
            </span>
          </p>
          <span className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-ink/45">
            {formatDate(a.date)}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row">
          {/* Thumbnail — 300px wide, matching the original static design;
              full-width 16:9 when stacked on mobile. On desktop (lg+) the
              frame stretches to the card row's full height: the body
              column renders ~5px taller than the old fixed 188px frame,
              which left a thin empty strip of card background under the
              photo. Stretching removes only that strip — the photo's
              crop shifts by those same ~5px, and no text moves. Below
              lg the meta grid wraps to two rows and the row runs far
              taller, so the fixed 188px frame stays there. */}
          <div className="relative aspect-video w-full shrink-0 self-start overflow-hidden sm:aspect-auto sm:h-[188px] sm:w-[300px] lg:h-auto lg:self-stretch">
            {thumb ? (
              // SafeImage serves the screenshot itself — the original
              // bytes, unoptimized (zero compromise on record images) —
              // with a spinner in the frame while it loads and a retry
              // prompt if it runs slow or fails. The frame owns the
              // size: fill + object-cover keeps the exact settled crop.
              <Image
                src={thumb}
                alt={
                  a.thumbnailUrl
                    ? `SYNDICATE vs ${a.opponent} — match poster`
                    : `${a.opponent} — deciding game screenshot`
                }
                fill
                sizes="(max-width: 639px) 100vw, 300px"
                className="img-in object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-card font-mono text-xs uppercase tracking-widest text-ink/30">
                No screenshot
              </div>
            )}
            <span
              className={`absolute left-3 top-3 px-2.5 py-1 font-condensed text-[13px] font-bold uppercase tracking-wider text-white sm:text-sm ${
                isWin ? "bg-brand badge-fx anim-loop" : "bg-zinc-600"
              }`}
            >
              {a.result}
            </span>
            <span className="absolute bottom-3 right-3 bg-black/75 px-2.5 py-1 font-condensed text-base font-bold leading-none text-white sm:text-lg">
              {a.finalScore}
            </span>
            {/* Light sweep across the thumbnail — plays once when the
                card arrives and again on hover (see .card-sheen). */}
            <span aria-hidden className="card-sheen" />
          </div>

          {/* Main column */}
          <div className="min-w-0 flex-1 px-3.5 pb-[0.4rem] pt-3.5 sm:px-[1.15rem] sm:pb-[1.1rem] sm:pt-[1.05rem]">
            <h3 className="mt-1 font-condensed text-[1.55rem] font-bold uppercase leading-none sm:mt-1.5 sm:text-4xl">
              SYNDICATE <span className="text-ink/40">vs</span> {a.opponent}
            </h3>
            <p className="mt-1.5 max-w-[36rem] text-[0.875rem] leading-normal text-ink/65 sm:mt-2 sm:text-[0.95rem]">
              {a.cardLine}
            </p>

            <dl className="mt-3.5 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-line pt-3 sm:mt-4 sm:gap-x-6 sm:gap-y-4 sm:pt-[0.85rem] lg:grid-cols-4">
              {/* The label names what the opponent IS in this record:
                  a creator on a Creators Record, a guild on an
                  Ordinary one — never a combined "Guild / Creator",
                  which is wrong on every Ordinary card. */}
              <Meta
                label={a.category === "CREATOR" ? "Creator" : "Guild"}
                value={a.opponent}
              />
              <Meta label="Mode" value={a.mode} />
              <Meta label="Map" value={a.map} />
              <Meta label="Format" value={a.format} />
            </dl>
          </div>

          {/* Side column — final score top-right, View match bottom-right.
              On mobile it becomes a bottom row under a divider, like the
              static design. */}
          <div className="mt-[0.35rem] flex shrink-0 items-center justify-between gap-4 border-t border-line px-3.5 py-2.5 sm:mt-0 sm:flex-col sm:items-end sm:justify-between sm:border-t-0 sm:pb-[1.1rem] sm:pl-0 sm:pr-[1.15rem] sm:pt-[1.05rem] sm:text-right">
            <div className="flex items-baseline gap-2 sm:block">
              <span className="whitespace-nowrap font-condensed text-[1.65rem] font-bold leading-none text-brand sm:text-[2rem]">
                {a.finalScore}
              </span>
              <span className="text-[0.64rem] font-bold uppercase tracking-[0.16em] text-ink/40 sm:mt-[0.3rem] sm:block sm:text-[0.7rem]">
                Final score
              </span>
            </div>
            <span className="whitespace-nowrap text-[0.78rem] font-bold uppercase tracking-[0.1em] text-brand sm:text-[0.84rem]">
              View match →
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink/40">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-[13px] font-medium text-ink/90 sm:text-sm" title={value}>
        {value}
      </dd>
    </div>
  );
}
