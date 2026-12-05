"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import { SHOWCASE, clip, poster } from "@/lib/showcase";
import { readMutedPref, setMutedPref, useMutedPref } from "@/lib/sound-pref";

/** Seconds of each Short to play before moving to the next one. */
const SEGMENT = 14;
const COUNT = SHOWCASE.length;

/** Signed distance from the active card, wrapping around (e.g. -1, 0, 1, 2). */
function offset(index: number, active: number) {
  let d = (index - active + COUNT) % COUNT;
  if (d > COUNT / 2) d -= COUNT;
  return d;
}

/**
 * A coverflow of the example Shorts. The centre card plays with sound and
 * advances to the next Short when its segment ends. Browsers refuse audible
 * autoplay before the visitor has interacted with the page, so in that case
 * it plays muted and turns the sound on at the first click or key press,
 * unless the visitor has muted it themselves. The mute choice is global
 * (lib/sound-pref), so it carries across sign-in, sign-up and later visits.
 */
export default function ShowcaseCarousel() {
  const [active, setActive] = useState(0);
  const muted = useMutedPref();
  const [blocked, setBlocked] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  // Read straight from storage in effects, so the very first play already
  // honours a mute chosen on another page.
  const mutedRef = useRef(false);
  useEffect(() => {
    mutedRef.current = muted;
    if (videoRef.current && muted) videoRef.current.muted = true;
  }, [muted]);

  const go = (step: number) => setActive((a) => (a + step + COUNT) % COUNT);

  // Start the centre video with sound; fall back to muted if the browser says no.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    mutedRef.current = readMutedPref();
    v.muted = mutedRef.current;
    v.play().catch(() => {
      v.muted = true;
      setBlocked(true);
      v.play().catch(() => {
        /* Still refused (e.g. low-power mode): the poster stays visible. */
      });
    });
  }, [active]);

  // After a blocked start, the first interaction anywhere turns the sound on.
  useEffect(() => {
    if (!blocked) return;
    const unlock = (event: Event) => {
      if ((event.target as Element | null)?.closest?.("[data-sound-toggle]")) return;
      setBlocked(false);
      const v = videoRef.current;
      if (v && !mutedRef.current) {
        v.muted = false;
        v.play().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [blocked]);

  const silent = muted || blocked;
  const toggleSound = () => {
    const next = !silent;
    setBlocked(false);
    setMutedPref(next);
    mutedRef.current = next;
    const v = videoRef.current;
    if (v) {
      v.muted = next;
      if (!next) v.play().catch(() => {});
    }
  };

  const current = SHOWCASE[active];

  return (
    <div className="mt-8 flex w-full flex-col items-center">
      <div
        className="relative h-[440px] w-full [perspective:1200px]"
        role="region"
        aria-roledescription="carousel"
        aria-label="Example Shorts"
      >
        {SHOWCASE.map((item, index) => {
          const d = offset(index, active);
          if (Math.abs(d) > 2) return null;
          const isActive = d === 0;
          return (
            <div
              key={item.id}
              className="absolute left-1/2 top-0 h-[440px] w-[248px] overflow-hidden rounded-[14px] bg-black shadow-[0_24px_60px_rgba(0,0,0,0.45)] transition-[transform,opacity,filter] duration-700 ease-[cubic-bezier(.2,.9,.1,1)]"
              style={{
                transform: `translateX(calc(-50% + ${d * 150}px)) translateZ(${-Math.abs(d) * 140}px) rotateY(${-d * 18}deg)`,
                opacity: isActive ? 1 : Math.abs(d) === 1 ? 0.55 : 0.2,
                zIndex: 10 - Math.abs(d),
                filter: isActive ? "none" : "saturate(.6)",
              }}
              aria-hidden={!isActive}
            >
              {isActive ? (
                <video
                  key={item.id}
                  ref={videoRef}
                  src={clip(item.id, 540, 0, SEGMENT)}
                  poster={poster(item.id, 496, 880, 1)}
                  playsInline
                  preload="auto"
                  onEnded={() => go(1)}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    if (barRef.current && v.duration)
                      barRef.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
                  }}
                  className="h-full w-full object-cover"
                  aria-label={`Example Short: ${item.topic}`}
                />
              ) : (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setActive(index)}
                  className="h-full w-full cursor-pointer p-0"
                >
                  <img src={poster(item.id, 496, 880, 1)} alt="" className="h-full w-full object-cover" />
                </button>
              )}
              {isActive && (
                <>
                  <button
                    type="button"
                    data-sound-toggle
                    onClick={toggleSound}
                    className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/75"
                    aria-label={silent ? "Unmute" : "Mute"}
                    aria-pressed={silent}
                  >
                    {silent ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                  </button>
                  {blocked && !muted && (
                    <span className="pointer-events-none absolute left-3 top-4 rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white backdrop-blur">
                      Tap anywhere for sound
                    </span>
                  )}
                  <span className="absolute inset-x-3 bottom-3 h-[3px] overflow-hidden rounded-full bg-white/25">
                    <span ref={barRef} className="block h-full w-full origin-left scale-x-0 bg-white" />
                  </span>
                </>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => go(-1)}
          className="absolute left-0 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          aria-label="Previous Short"
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          className="absolute right-0 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          aria-label="Next Short"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="mt-6 w-full rounded-[10px] border border-dashed border-white/15 px-5 py-4" aria-live="polite">
        <div className="flex items-end gap-4">
          <p className="m-0 line-clamp-3 flex-1 text-xs leading-4 text-white/45">
            <span className="font-semibold text-white">/explain</span>{" "}
            <span className="text-white/80">{current.topic}</span>, {current.detail}
          </p>
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[#c8203a] text-white">
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>

      <div className="mt-6 flex gap-2">
        {SHOWCASE.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActive(index)}
            className={
              active === index ? "h-1 w-8 rounded-full bg-white p-0" : "h-1 w-3 rounded-full bg-white/35 p-0"
            }
            aria-label={`Show example ${index + 1}`}
            aria-current={active === index}
          />
        ))}
      </div>
    </div>
  );
}
