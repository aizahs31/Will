"use client";
/* Vendored as-is from the design inspo; its effects sync media queries into state on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
/* Local change: rails widened md:max-w-3xl -> md:max-w-6xl to match the page column. */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

function cn(...classes: Array<string | undefined | null | false>): string {
  return classes.filter(Boolean).join(" ");
}

export interface FooterLinkItem {
  label: string;
  href: string;
  external?: boolean;
}

export interface FooterMetaItem {
  label: string;
  value: string;
  href?: string;
}

export interface AsciiEditorialShowcaseProps
  extends React.HTMLAttributes<HTMLElement> {
  /** Brand or developer name used in the outlined CAD signature, copyright, and ASCII flame glyph pool */
  brandName?: string;
  /** Short subtitle / technical role line */
  tagline?: string;
  /** Copyright year */
  copyrightYear?: string;
  /** Primary site navigation links */
  siteLinks?: FooterLinkItem[];
  /** Social & contact links */
  connectLinks?: FooterLinkItem[];
  /** Agent-facing & technical endpoints */
  endpointLinks?: FooterLinkItem[];
  /** Compact technical stack / license metadata fields */
  systemMeta?: FooterMetaItem[];
  /** Enable or hide the bottom procedural ASCII fire canvas */
  showFire?: boolean;
  /** Flame height and heat energy (0.25 to 1.0) */
  fireIntensity?: number;
  /** Simulation tick speed multiplier (0.25 to 2.5) */
  fireSpeed?: number;
  /** Interactive pointer wind/heat stoking on the ASCII fire canvas */
  interactiveFire?: boolean;
  /** Color theme: "auto" follows Tailwind dark mode, or force "light" / "dark" */
  theme?: "auto" | "light" | "dark";
}

const DEFAULT_SITE_LINKS: FooterLinkItem[] = [
  { label: "Home", href: "/" },
  { label: "Components", href: "/components" },
  { label: "Blocks", href: "/blocks" },
  { label: "Blog", href: "/blog" },
  { label: "Craft", href: "/craft" },
];

const DEFAULT_CONNECT_LINKS: FooterLinkItem[] = [
  { label: "GitHub", href: "https://github.com", external: true },
  { label: "X / Twitter", href: "https://x.com", external: true },
  { label: "LinkedIn", href: "https://linkedin.com", external: true },
  { label: "Email", href: "mailto:hello@syed.dev" },
];

const DEFAULT_ENDPOINT_LINKS: FooterLinkItem[] = [
  { label: "llms.txt", href: "/llms.txt" },
  { label: "rss.xml", href: "/rss.xml" },
  { label: "registry.json", href: "/r/registry.json" },
  { label: "sitemap.xml", href: "/sitemap.xml" },
];

const DEFAULT_SYSTEM_META: FooterMetaItem[] = [
  { label: "Stack", value: "Next.js 16 · React 19" },
  { label: "Styling", value: "Tailwind CSS v4" },
  { label: "Registry", value: "shadcn/ui compatible" },
  { label: "License", value: "MIT" },
];

function fastHash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const SPARK_CHARS = [".", ".", ":", "."];
const WISP_CHARS = [".", ":", "/", "\\", "-", ":"];
const EDGE_CHARS = ["/", "\\", "+", "*", "=", ":", "/", "\\"];

function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

interface FooterAsciiFireProps {
  brandName: string;
  intensity: number;
  speed: number;
  paused: boolean;
  interactive: boolean;
  reducedMotion: boolean;
  theme: "auto" | "light" | "dark";
}

function FooterAsciiFire({
  brandName,
  intensity,
  speed,
  paused,
  interactive,
  reducedMotion,
  theme,
}: FooterAsciiFireProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: -1, y: -1, active: false });
  const [detectedDark, setDetectedDark] = useState(false);

  // Observe document dark class so "auto" theme updates the canvas immediately
  useEffect(() => {
    if (typeof document === "undefined") return;
    const checkDark = () => {
      const root = document.documentElement;
      if (root.classList.contains("dark")) return true;
      if (root.classList.contains("light")) return false;
      return (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      );
    };
    setDetectedDark(checkDark());

    const observer = new MutationObserver(() => setDetectedDark(checkDark()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  const isDark = theme === "dark" ? true : theme === "light" ? false : detectedDark;

  const brandPool = useMemo(() => {
    const letters = brandName
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .split("");
    return letters.length > 0 ? letters : ["S", "Y", "E", "D"];
  }, [brandName]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let accumulator = 0;
    let tickCount = 0;
    let simTime = 0;
    let riseProgress = reducedMotion ? 1 : 0.14;

    const clampedIntensity = Math.max(0.25, Math.min(1, intensity));
    const clampedSpeed = Math.max(0.25, Math.min(2.5, speed));

    let cols = 0;
    let rows = 0;
    let cellW = 7.0;
    let cellH = 10.8;
    let heat = new Float32Array(0);
    let nextHeat = new Float32Array(0);

    const allocateGrid = (width: number, height: number) => {
      cellW = width < 480 ? 6.2 : 7.0;
      cellH = width < 480 ? 9.6 : 10.8;

      const newCols = Math.max(24, Math.ceil(width / cellW));
      const newRows = Math.max(12, Math.ceil(height / cellH));

      if (newCols !== cols || newRows !== rows) {
        cols = newCols;
        rows = newRows;
        heat = new Float32Array(cols * rows);
        nextHeat = new Float32Array(cols * rows);
      }
    };

    const stepFire = (dtStep: number) => {
      if (cols === 0 || rows === 0) return;

      tickCount += 1;
      simTime += dtStep;
      riseProgress = Math.min(1, riseProgress + dtStep * 0.85);

      const easedRise = 1 - Math.pow(1 - riseProgress, 3);
      const targetReachRows = Math.max(
        6,
        rows * (0.34 + clampedIntensity * 0.56) * easedRise
      );
      const baseCooling = 1.06 / targetReachRows;

      const ptr = pointerRef.current;
      const ptrCol = ptr.active ? Math.floor(ptr.x * cols) : -1;
      const ptrRow = ptr.active ? Math.floor(ptr.y * rows) : -1;

      // Seed bottom ember bed with multi-plume shifting turbulence
      for (let c = 0; c < cols; c++) {
        const nx = c / Math.max(1, cols - 1);
        const plumeWave =
          0.54 +
          0.22 * Math.sin(nx * 13.0 + simTime * 1.4) +
          0.15 * Math.cos(nx * 27.0 - simTime * 2.0 + 0.7) +
          0.1 * Math.sin(nx * 44.0 + simTime * 3.1);

        const flicker = fastHash(c, tickCount, 13);
        const bedHeat = Math.min(
          1,
          Math.max(0.26, (plumeWave * 0.82 + flicker * 0.4) * easedRise)
        );

        heat[(rows - 1) * cols + c] = bedHeat;
        if (rows > 2) {
          const idx2 = (rows - 2) * cols + c;
          heat[idx2] = Math.max(
            heat[idx2] * 0.45,
            bedHeat * (0.8 + fastHash(c, tickCount, 29) * 0.25)
          );
        }
      }

      // Pointer heat & draft stoking
      if (interactive && ptr.active && ptrCol >= 0 && ptrRow >= 0) {
        const radius = Math.max(3, Math.floor(cols * 0.055));
        for (let dy = -radius; dy <= radius; dy++) {
          const r = ptrRow + dy;
          if (r < 1 || r >= rows) continue;
          for (let dx = -radius; dx <= radius; dx++) {
            const c = ptrCol + dx;
            if (c < 0 || c >= cols) continue;
            const d2 = dx * dx + dy * dy;
            if (d2 <= radius * radius) {
              const boost = (1 - d2 / (radius * radius)) * 0.62;
              const idx = r * cols + c;
              heat[idx] = Math.min(1, Math.max(heat[idx], boost));
            }
          }
        }
      }

      // Cellular upward advection with stochastic wind & cooling pockets
      for (let r = 0; r < rows - 1; r++) {
        const heightRatio = (rows - 1 - r) / Math.max(1, rows - 1);
        for (let c = 0; c < cols; c++) {
          const rndWind = fastHash(c, r, tickCount * 3 + 7);
          const rndDecay = fastHash(c, r, tickCount * 5 + 19);

          const breeze = Math.sin(simTime * 1.15 + r * 0.14) * 0.2;
          let srcCol = c;
          if (rndWind + breeze < 0.31) srcCol = c - 1;
          else if (rndWind + breeze > 0.69) srcCol = c + 1;

          if (srcCol < 0) srcCol = 0;
          else if (srcCol >= cols) srcCol = cols - 1;

          const below = heat[(r + 1) * cols + srcCol];
          const belowCenter = heat[(r + 1) * cols + c];
          const below2 =
            r + 2 < rows ? heat[(r + 2) * cols + c] : belowCenter;

          const advected = below * 0.62 + belowCenter * 0.24 + below2 * 0.14;
          const eddy =
            Math.sin(c * 0.28 + simTime * 1.7) *
            Math.cos(r * 0.24 - simTime * 2.5);
          const cooling =
            baseCooling *
            (0.45 + rndDecay * 1.2 + (eddy > 0.35 ? 0.5 : 0)) *
            (1 + heightRatio * 0.42);

          const v = advected - cooling;
          nextHeat[r * cols + c] = v > 0.015 ? v : 0;
        }
      }

      for (let c = 0; c < cols; c++) {
        nextHeat[(rows - 1) * cols + c] = heat[(rows - 1) * cols + c];
      }
      const tmp = heat;
      heat = nextHeat;
      nextHeat = tmp;
    };

    const renderGrid = () => {
      const parent = canvas.parentElement;
      if (!parent || cols === 0 || rows === 0) return;
      const width = parent.clientWidth;
      const height = parent.clientHeight;

      ctx.clearRect(0, 0, width, height);
      ctx.font = `500 ${Math.round(cellH - 1.5)}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textBaseline = "top";

      const glyphTick = Math.floor(tickCount / 2);

      for (let r = 0; r < rows; r++) {
        const py = r * cellH;
        const rowOffset = r * cols;

        for (let c = 0; c < cols; c++) {
          const h = heat[rowOffset + c];
          if (h < 0.065) continue;

          const pick = fastHash(c, r, glyphTick);
          let ch = " ";
          let alpha = 1;

          if (h < 0.15) {
            if (pick < 0.56) continue;
            ch = SPARK_CHARS[Math.floor(pick * SPARK_CHARS.length) % SPARK_CHARS.length];
            alpha = 0.38 + h * 1.6;
          } else if (h < 0.30) {
            if (pick < 0.14) continue;
            ch = WISP_CHARS[Math.floor(pick * WISP_CHARS.length) % WISP_CHARS.length];
            alpha = 0.48 + h * 1.05;
          } else if (h < 0.50) {
            ch = EDGE_CHARS[Math.floor(pick * EDGE_CHARS.length) % EDGE_CHARS.length];
            alpha = 0.68 + h * 0.4;
          } else if (h < 0.76) {
            if (pick < 0.16) {
              ch = pick < 0.08 ? "/" : "\\";
            } else if (pick < 0.24) {
              ch = "*";
            } else {
              const bIdx =
                Math.floor(fastHash(c, r, glyphTick + 97) * brandPool.length) %
                brandPool.length;
              ch = brandPool[bIdx];
            }
            alpha = 0.86;
          } else {
            if (pick < 0.78) {
              ch = "#";
            } else {
              const bIdx =
                Math.floor(fastHash(c, r, glyphTick + 41) * brandPool.length) %
                brandPool.length;
              ch = brandPool[bIdx];
            }
            alpha = 0.96;
          }

          ctx.fillStyle = isDark
            ? `rgba(244,244,245,${Math.min(1, alpha).toFixed(2)})`
            : `rgba(24,24,27,${Math.min(0.88, alpha * 0.88).toFixed(2)})`;
          ctx.fillText(ch, c * cellW, py);
        }
      }
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = parent.clientWidth;
      const height = parent.clientHeight;
      if (width <= 0 || height <= 0) return;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      allocateGrid(width, height);

      if (reducedMotion) {
        riseProgress = 1;
        for (let i = 0; i < 40; i++) {
          stepFire(1 / 28);
        }
        renderGrid();
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    const fixedStep = 1 / 28;
    const loop = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.08);
      lastTs = ts;

      if (!paused && !reducedMotion) {
        accumulator += dt * clampedSpeed;
        let steps = 0;
        while (accumulator >= fixedStep && steps < 3) {
          stepFire(fixedStep);
          accumulator -= fixedStep;
          steps += 1;
        }
        renderGrid();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(loop);
      }
    };

    if (!reducedMotion) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [brandPool, intensity, speed, paused, reducedMotion, interactive, isDark]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!interactive) return;
      const rect = e.currentTarget.getBoundingClientRect();
      pointerRef.current = {
        x: (e.clientX - rect.left) / Math.max(1, rect.width),
        y: (e.clientY - rect.top) / Math.max(1, rect.height),
        active: true,
      };
    },
    [interactive]
  );

  const handlePointerLeave = useCallback(() => {
    pointerRef.current.active = false;
  }, []);

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
      className="block h-full w-full"
    />
  );
}

export const AsciiEditorialShowcase = forwardRef<
  HTMLElement,
  AsciiEditorialShowcaseProps
>(function AsciiEditorialShowcase(
  {
    brandName = "SYED",
    tagline = "Personal developer portfolio, MDX documentation, and open-source component registry.",
    copyrightYear = "2026",
    siteLinks = DEFAULT_SITE_LINKS,
    connectLinks = DEFAULT_CONNECT_LINKS,
    endpointLinks = DEFAULT_ENDPOINT_LINKS,
    systemMeta = DEFAULT_SYSTEM_META,
    showFire = true,
    fireIntensity = 0.68,
    fireSpeed = 1,
    interactiveFire = true,
    theme = "auto",
    className,
    style,
    ...rest
  },
  forwardedRef
) {
  const uid = useId().replace(/:/g, "");
  const [clock, setClock] = useState<string>(() => formatClock(new Date()));
  const [firePaused, setFirePaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatClock(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleScrollTop = useCallback(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({
        top: 0,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  }, [reducedMotion]);

  const displayBrand = brandName.trim() || "SYED";

  // Explicit theme classes honoring DESIGN.md zinc paper-and-ink semantics
  const surfaceClass =
    theme === "dark"
      ? "bg-zinc-950 text-zinc-50"
      : theme === "light"
        ? "bg-white text-zinc-950"
        : "bg-white text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50";

  const lineBorderClass =
    theme === "dark"
      ? "border-zinc-800/80"
      : theme === "light"
        ? "border-zinc-200/90"
        : "border-zinc-200/90 dark:border-zinc-800/80";

  const mutedTextClass =
    theme === "dark"
      ? "text-zinc-400"
      : theme === "light"
        ? "text-zinc-500"
        : "text-zinc-500 dark:text-zinc-400";

  const hoverBgClass =
    theme === "dark"
      ? "hover:bg-zinc-900/70"
      : theme === "light"
        ? "hover:bg-zinc-100/70"
        : "hover:bg-zinc-100/70 dark:hover:bg-zinc-900/70";

  const stripeColor =
    theme === "dark"
      ? "rgba(255,255,255,0.06)"
      : theme === "light"
        ? "rgba(24,24,27,0.06)"
        : "color-mix(in oklab, currentColor 7%, transparent)";

  return (
    <footer
      ref={forwardedRef}
      id={`site-footer-cad-${uid}`}
      aria-label={`${displayBrand} site footer`}
      style={style}
      className={cn(
        "relative w-full overflow-x-clip px-2 antialiased transition-colors duration-200",
        surfaceClass,
        className
      )}
      {...rest}
    >
      {/* FULL-BLEED TOP SCREEN RULE + STRIPED DIVIDER RAIL */}
      <div className={cn("w-full border-t", lineBorderClass)}>
        <div
          aria-hidden="true"
          className={cn("mx-auto h-8 w-full border-x md:max-w-6xl", lineBorderClass)}
          style={{
            backgroundImage: `repeating-linear-gradient(-45deg, ${stripeColor} 0, ${stripeColor} 1px, transparent 1px, transparent 10px)`,
          }}
        />
      </div>

      {/* CAD METADATA 2-COL (MOBILE) -> 4-COL (MD+) FIELD GRID */}
      <div className={cn("w-full border-t", lineBorderClass)}>
        <div
          className={cn(
            "mx-auto grid w-full grid-cols-2 border-x md:max-w-6xl md:grid-cols-4",
            lineBorderClass
          )}
        >
          {/* Field 01: Site Navigation */}
          <div
            className={cn(
              "flex flex-col gap-3 border-r border-b p-4 md:border-b-0",
              lineBorderClass
            )}
          >
            <h2
              className={cn(
                "font-mono text-[0.625rem]/4 font-medium uppercase tracking-wider",
                mutedTextClass
              )}
            >
              Index
            </h2>
            <nav aria-label="Footer navigation">
              <ul className="space-y-1.5 text-sm">
                {siteLinks.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-sm transition-colors duration-150 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
                        mutedTextClass,
                        theme === "dark"
                          ? "hover:text-zinc-50"
                          : theme === "light"
                            ? "hover:text-zinc-950"
                            : "hover:text-zinc-950 dark:hover:text-zinc-50"
                      )}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Field 02: Connect */}
          <div
            className={cn(
              "flex flex-col gap-3 border-b p-4 md:border-r md:border-b-0",
              lineBorderClass
            )}
          >
            <h2
              className={cn(
                "font-mono text-[0.625rem]/4 font-medium uppercase tracking-wider",
                mutedTextClass
              )}
            >
              Connect
            </h2>
            <ul className="space-y-1.5 text-sm">
              {connectLinks.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noreferrer noopener" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-sm transition-colors duration-150 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
                      mutedTextClass,
                      theme === "dark"
                        ? "hover:text-zinc-50"
                        : theme === "light"
                          ? "hover:text-zinc-950"
                          : "hover:text-zinc-950 dark:hover:text-zinc-50"
                    )}
                  >
                    <span>{item.label}</span>
                    {item.external && (
                      <span
                        aria-hidden="true"
                        className="font-mono text-[10px] opacity-60"
                      >
                        &#8599;
                      </span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Field 03: Technical System Specs */}
          <div
            className={cn(
              "flex flex-col gap-3 border-r p-4",
              lineBorderClass
            )}
          >
            <h2
              className={cn(
                "font-mono text-[0.625rem]/4 font-medium uppercase tracking-wider",
                mutedTextClass
              )}
            >
              System
            </h2>
            <dl className="space-y-2">
              {systemMeta.map((meta) => (
                <div key={meta.label} className="flex flex-col">
                  <dt
                    className={cn(
                      "font-mono text-[0.625rem]/3.5 uppercase tracking-wider opacity-75",
                      mutedTextClass
                    )}
                  >
                    {meta.label}
                  </dt>
                  <dd className="font-mono text-xs/5 tracking-tight">
                    {meta.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Field 04: Agent & Machine Endpoints */}
          <div className="flex flex-col gap-3 p-4">
            <h2
              className={cn(
                "font-mono text-[0.625rem]/4 font-medium uppercase tracking-wider",
                mutedTextClass
              )}
            >
              Endpoints
            </h2>
            <ul className="space-y-1.5 font-mono text-xs/5">
              {endpointLinks.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-sm transition-colors duration-150 hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
                      mutedTextClass,
                      theme === "dark"
                        ? "hover:text-zinc-50"
                        : theme === "light"
                          ? "hover:text-zinc-950"
                          : "hover:text-zinc-950 dark:hover:text-zinc-50"
                    )}
                  >
                    /{item.label.replace(/^\//, "")}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* RULED TECHNICAL BUILD & CONTROL BAR */}
      <div className={cn("w-full border-t", lineBorderClass)}>
        <div
          className={cn(
            "mx-auto flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 border-x px-4 py-3 md:max-w-6xl",
            lineBorderClass
          )}
        >
          <p className={cn("text-xs text-pretty max-w-md", mutedTextClass)}>
            {tagline}
          </p>

          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className={cn("tabular-nums", mutedTextClass)}>
              &copy; {copyrightYear} {displayBrand}
            </span>

            <span aria-hidden="true" className={cn("opacity-40", mutedTextClass)}>
              /
            </span>

            <time
              aria-label="Current local time"
              className={cn("tabular-nums", mutedTextClass)}
            >
              {clock}
            </time>

            {showFire && (
              <button
                type="button"
                onClick={() => setFirePaused((prev) => !prev)}
                aria-pressed={firePaused}
                aria-label={
                  firePaused ? "Resume ASCII fire effect" : "Pause ASCII fire effect"
                }
                title={firePaused ? "Resume ASCII fire" : "Pause ASCII fire"}
                className={cn(
                  "inline-flex h-6 items-center justify-center rounded-md border px-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
                  lineBorderClass,
                  hoverBgClass
                )}
              >
                {firePaused ? "Play" : "Pause"}
              </button>
            )}

            <button
              type="button"
              onClick={handleScrollTop}
              aria-label="Scroll back to top"
              title="Back to top"
              className={cn(
                "inline-flex h-6 items-center justify-center rounded-md border px-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
                lineBorderClass,
                hoverBgClass
              )}
            >
              Top &uarr;
            </button>
          </div>
        </div>
      </div>

      {/* SIGNATURE CAD OUTLINED TITLE + PROCEDURAL ASCII FIRE STAGE */}
      <div className={cn("w-full border-t border-b", lineBorderClass)}>
        <div
          className={cn(
            "relative mx-auto w-full overflow-hidden border-x md:max-w-6xl",
            showFire ? "h-48 sm:h-56 md:h-64" : "py-8 sm:py-10",
            lineBorderClass
          )}
        >
          {/* CAD Corner Registration Marks */}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-2 left-3 z-20 font-mono text-[10px] uppercase tracking-widest opacity-55",
              mutedTextClass
            )}
          >
            + 00.FTR
          </span>
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-2 right-3 z-20 font-mono text-[10px] uppercase tracking-widest opacity-55",
              mutedTextClass
            )}
          >
            {showFire ? (firePaused ? "ASCII.IDLE" : "ASCII.LIVE") : "CAD.STATIC"} +
          </span>

          {/* Large Outlined Architectural Site Title */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none flex w-full items-center justify-center px-4 select-none",
              showFire ? "absolute inset-0 z-10 pb-6" : "relative"
            )}
          >
            <span
              className="font-sans text-[clamp(3.75rem,14vw,7.5rem)] font-semibold uppercase leading-none tracking-[-0.04em] text-transparent opacity-30 dark:opacity-25"
              style={{
                WebkitTextStroke: "1px currentColor",
              }}
            >
              {displayBrand}
            </span>
          </div>

          {/* Rising Cellular ASCII Fire Layer */}
          {showFire && (
            <div className="relative z-20 h-full w-full">
              <FooterAsciiFire
                brandName={displayBrand}
                intensity={fireIntensity}
                speed={fireSpeed}
                paused={firePaused}
                interactive={interactiveFire}
                reducedMotion={reducedMotion}
                theme={theme}
              />
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM SAFE-AREA SPACER FOR MOBILE FLOATING NAV */}
      <div aria-hidden="true" className="h-6 sm:h-4" />
    </footer>
  );
});

AsciiEditorialShowcase.displayName = "AsciiEditorialShowcase";

export { AsciiEditorialShowcase as component, AsciiEditorialShowcase as Component };
export default AsciiEditorialShowcase;
