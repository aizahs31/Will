"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  HeartbeatTimeline,
  NameTag,
  SealedEnvelopeTimeline,
} from "@/app/infographics";

const IDEA_CYCLE_MS = 7000;

interface IdeaStoryProps {
  ensName: string;
  pinModel: string;
}

const SLIDES = [
  {
    id: "will",
    kicker: "01 / 03 · Last Will",
    title: "The agent must check in every minute.",
    body: "If it ever stops, the blockchain itself—not a server we run—moves the money to safety and hands it back to the owner.",
    aura: "bg-[radial-gradient(circle,rgba(244,63,94,0.16)_0%,transparent_70%)]",
    dot: "bg-rose-500",
  },
  {
    id: "sealed",
    kicker: "02 / 03 · Sealed decisions",
    title: "Every decision is published as a sealed envelope first.",
    body: "A hash goes to HCS before the trade and is opened only after it settles. Fully auditable, and nobody can trade ahead of it.",
    aura: "bg-[radial-gradient(circle,rgba(245,158,11,0.16)_0%,transparent_70%)]",
    dot: "bg-amber-500",
  },
  {
    id: "pin",
    kicker: "03 / 03 · Brain Pin",
    title: "Its public ENS name records which brain it runs.",
    body: "The agent can't edit those owner-locked records—it can only update agent.status. Any silent model or prompt swap shows instantly.",
    aura: "bg-[radial-gradient(circle,rgba(139,92,246,0.16)_0%,transparent_70%)]",
    dot: "bg-violet-500",
  },
] as const;

export function IdeaStory({ ensName, pinModel }: IdeaStoryProps) {
  const [active, setActive] = useState(0);
  const [dir, setDir] = useState(1);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion() ?? false;

  const isRunning = inView && tabVisible;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setTimeout(() => {
      setDir(1);
      setActive((i) => (i + 1) % SLIDES.length);
    }, IDEA_CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [isRunning, active]);

  const go = (nextDir: -1 | 1) => {
    setDir(nextDir);
    setActive((i) => (i + nextDir + SLIDES.length) % SLIDES.length);
  };

  const jump = (index: number) => {
    if (index === active) return;
    setDir(index > active ? 1 : -1);
    setActive(index);
  };

  const slide = SLIDES[active];

  return (
    <div
      ref={containerRef}
      className="relative my-7 overflow-hidden rounded-xl bg-card"
    >
      {/* Ambient fluid aura matching the active story pillar */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -left-24 -top-24 size-96 rounded-full transition-all duration-700 ${slide.aura}`}
      />

      {/* Left / Right manual intervention buttons */}
      <button
        type="button"
        onClick={() => go(-1)}
        aria-label="Previous idea"
        className="absolute left-3 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-foreground backdrop-blur-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground sm:left-4 sm:size-10"
      >
        <ChevronLeft className="size-4" />
      </button>

      <button
        type="button"
        onClick={() => go(1)}
        aria-label="Next idea"
        className="absolute right-3 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-background/85 text-foreground backdrop-blur-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground sm:right-4 sm:size-10"
      >
        <ChevronRight className="size-4" />
      </button>

      {/* Story stage */}
      <div className="relative z-10 px-14 py-10 sm:px-20 sm:py-12">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={slide.id}
            custom={dir}
            initial={
              reducedMotion
                ? false
                : { opacity: 0, x: dir * 28 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              reducedMotion
                ? undefined
                : { opacity: 0, x: dir * -28 }
            }
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="grid h-[560px] grid-cols-1 items-center gap-8 sm:h-[520px] lg:h-[400px] lg:grid-cols-[1fr_1.25fr] lg:gap-12"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                <span className={`size-1.5 rounded-full ${slide.dot}`} />
                {slide.kicker}
              </div>
              <h3 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {slide.title}
              </h3>
              <p className="max-w-[42ch] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                {slide.body}
              </p>
            </div>

            <div className="flex w-full items-center justify-center">
              <div className="w-full max-w-[540px] rounded-lg bg-background/60 p-4 sm:p-6">
                {active === 0 && <HeartbeatTimeline />}
                {active === 1 && <SealedEnvelopeTimeline />}
                {active === 2 && (
                  <div className="mx-auto max-w-[380px]">
                    <NameTag
                      name={ensName}
                      model={pinModel}
                      promptHash="0x830e14…4167"
                      vault="0x85bA…E39A"
                    />
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Step indicators */}
        <div className="mt-8 flex items-center justify-center gap-2">
          {SLIDES.map((sItem, i) => (
            <button
              key={sItem.id}
              type="button"
              onClick={() => jump(i)}
              aria-label={`Go to ${sItem.kicker}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === active
                  ? "w-8 bg-foreground"
                  : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60"
              }`}
            />
          ))}
        </div>
      </div>

      {/* 7-second auto-advance progress bar */}
      <div className="h-0.5 w-full bg-border/60">
        {isRunning && !reducedMotion ? (
          <motion.div
            key={`${slide.id}-${active}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: IDEA_CYCLE_MS / 1000, ease: "linear" }}
            style={{ transformOrigin: "left" }}
            className="h-full w-full bg-foreground/70"
          />
        ) : (
          <div className="h-full w-0 bg-foreground/70" />
        )}
      </div>
    </div>
  );
}
