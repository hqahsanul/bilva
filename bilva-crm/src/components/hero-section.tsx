"use client";

import React, { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { motion, type Variants } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PresetType =
  | "fade"
  | "slide"
  | "scale"
  | "blur"
  | "blur-slide"
  | "zoom"
  | "flip"
  | "bounce"
  | "rotate"
  | "swing";

type AnimatedGroupProps = {
  children: ReactNode;
  className?: string;
  variants?: {
    container?: Variants;
    item?: Variants;
  };
  preset?: PresetType;
};

const defaultContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const defaultItemVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

const presetVariants: Record<
  PresetType,
  { container: Variants; item: Variants }
> = {
  fade: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0 },
      visible: { opacity: 1 },
    },
  },
  slide: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, y: 20 },
      visible: { opacity: 1, y: 0 },
    },
  },
  scale: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, scale: 0.8 },
      visible: { opacity: 1, scale: 1 },
    },
  },
  blur: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, filter: "blur(4px)" },
      visible: { opacity: 1, filter: "blur(0px)" },
    },
  },
  "blur-slide": {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, filter: "blur(4px)", y: 20 },
      visible: { opacity: 1, filter: "blur(0px)", y: 0 },
    },
  },
  zoom: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, scale: 0.5 },
      visible: {
        opacity: 1,
        scale: 1,
        transition: { type: "spring" as const, stiffness: 300, damping: 20 },
      },
    },
  },
  flip: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, rotateX: -90 },
      visible: {
        opacity: 1,
        rotateX: 0,
        transition: { type: "spring" as const, stiffness: 300, damping: 20 },
      },
    },
  },
  bounce: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, y: -50 },
      visible: {
        opacity: 1,
        y: 0,
        transition: { type: "spring" as const, stiffness: 400, damping: 10 },
      },
    },
  },
  rotate: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, rotate: -180 },
      visible: {
        opacity: 1,
        rotate: 0,
        transition: { type: "spring" as const, stiffness: 200, damping: 15 },
      },
    },
  },
  swing: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, rotate: -10 },
      visible: {
        opacity: 1,
        rotate: 0,
        transition: { type: "spring" as const, stiffness: 300, damping: 8 },
      },
    },
  },
};

export function AnimatedGroup({
  children,
  className,
  variants,
  preset,
}: AnimatedGroupProps) {
  const selectedVariants = preset
    ? presetVariants[preset]
    : { container: defaultContainerVariants, item: defaultItemVariants };
  const containerVariants = variants?.container || selectedVariants.container;
  const itemVariants = variants?.item || selectedVariants.item;

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={containerVariants}
      className={cn(className)}
    >
      {React.Children.map(children, (child, index) => (
        <motion.div key={index} variants={itemVariants}>
          {child}
        </motion.div>
      ))}
    </motion.div>
  );
}

function SignalSummary() {
  const signals = [
    ["Velocity detected", "18 posts", "bg-foreground"],
    ["Reply headroom", "72%", "bg-foreground/60"],
    ["Best window", "14 min", "bg-foreground/40"],
  ];

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-px border border-border bg-border sm:grid-cols-3">
      {signals.map(([label, value, indicator]) => (
        <div key={label} className="bg-background px-5 py-4 text-left">
          <div className="flex items-center gap-2">
            <span className={cn("h-1.5 w-1.5 rounded-full", indicator)} />
            <span className="text-xs text-muted-foreground">{label}</span>
          </div>
          <p className="mt-1 text-lg font-semibold tracking-tight text-foreground">{value}</p>
        </div>
      ))}
    </div>
  );
}

export function HeroSection({ authenticated = false }: { authenticated?: boolean }) {
  const gradientRef = useRef<HTMLDivElement>(null);

  const transitionVariants = {
    item: {
      hidden: {
        opacity: 0,
        filter: "blur(12px)",
        y: 12,
      },
      visible: {
        opacity: 1,
        filter: "blur(0px)",
        y: 0,
        transition: {
          type: "spring" as const,
          bounce: 0.3,
          duration: 1.5,
        },
      },
    },
  };

  useEffect(() => {
    if (!gradientRef.current) return;
    gsap.fromTo(
      gradientRef.current,
      { opacity: 0, y: -30 },
      { opacity: 1, y: 0, duration: 1.6, ease: "power3.out" },
    );
  }, []);

  return (
    <div className="p-4 sm:p-6 overflow-hidden rounded-xl">
      <div className="relative w-full">
        {/* Soft pastel glass gradient background */}
        <div
          ref={gradientRef}
          className="absolute inset-0 -z-10 transition-colors duration-700 dark:bg-black max-h-[90vh] rounded-2xl"
          style={{
            backgroundImage: `
                linear-gradient(180deg, #ffffff 0%, #f5f5f5 25%, #e5e5e5 50%, #d4d4d4 70%, #c4c4c4 85%, #f3f3f3 100%),
                radial-gradient(at 20% 30%, #ffffff33 0%, transparent 60%),
                radial-gradient(at 80% 70%, #e5e5e533 0%, transparent 70%)
            `,
            backgroundBlendMode: "overlay, screen",
            backdropFilter: "blur(40px)",
            WebkitBackdropFilter: "blur(40px)",
          }}
        />

        <div className="pt-8 pb-10 sm:pt-14 sm:pb-14 text-center">
          <div className="relative max-w-3xl mx-auto px-4">
            <h1 className="text-3xl sm:text-5xl md:text-6xl text-gray-800 dark:text-gray-200 font-bold tracking-tight">
              Find the right post to reply to before the thread gets crowded
            </h1>
            <p className="mt-4 text-base sm:text-lg text-gray-500 dark:text-gray-400 max-w-2xl mx-auto">
              Find breakout conversations, use your own stories and proof, and
              write a reply you review before posting.
            </p>
            <AnimatedGroup
              variants={{
                container: {
                  visible: {
                    transition: {
                      staggerChildren: 0.05,
                      delayChildren: 0.75,
                    },
                  },
                },
                ...transitionVariants,
              }}
              className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row"
            >
              <div
                key={1}
                className="rounded-[0.875rem]"
              >
                <Button
                  asChild
                  size="lg"
                  className="rounded-[0.875rem] border-black bg-black px-5 text-[15px] text-white shadow-none hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/85"
                >
                  <a href={authenticated ? "/dashboard" : "/signup"} className="text-nowrap">
                    {authenticated ? "Dashboard" : "Start free trial"}
                  </a>
                </Button>
              </div>
              <div
                key={2}
                className="rounded-[0.875rem]"
              >
                <Button
                  size="lg"
                  asChild
                  className="rounded-[0.875rem] border-neutral-300 bg-white px-5 text-[15px] text-black shadow-none transition-colors hover:bg-neutral-50 hover:text-black"
                >
                  <a href="/request-demo" className="text-nowrap">
                    Request a demo
                  </a>
                </Button>
              </div>
            </AnimatedGroup>
          </div>
        </div>

        {/* Bilva dashboard preview */}
        <AnimatedGroup
          variants={{
            container: {
              visible: {
                transition: {
                  staggerChildren: 0.05,
                  delayChildren: 0.75,
                },
              },
            },
            ...transitionVariants,
          }}
        >
          <div className="relative overflow-hidden px-2 sm:px-4">
            <div className="ring-background relative mx-auto max-w-5xl overflow-hidden rounded-t-2xl border border-border border-b-0 bg-background p-3 shadow-xl shadow-zinc-950/15 ring-1 sm:p-4">
              <a href="#demo" className="block" aria-label="View interactive Bilva demo">
                <div className="grid overflow-hidden rounded-xl border border-border bg-muted/20 text-left sm:grid-cols-[180px_250px_1fr]">
                  <aside className="hidden border-r border-border bg-background p-4 sm:block">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-xs font-bold text-background">X</span>
                      Bilva
                    </div>
                    <nav className="mt-8 space-y-1 text-xs">
                      {["Command Radar", "Watchlists", "Saved angles", "Analytics"].map((item, index) => (
                        <div key={item} className={cn("rounded-md px-3 py-2", index === 0 ? "bg-foreground text-background" : "text-muted-foreground")}>
                          {item}
                        </div>
                      ))}
                    </nav>
                    <div className="mt-12 rounded-lg border border-border p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">System status</p>
                      <p className="mt-2 text-xs font-medium">All systems operational</p>
                      <div className="mt-2 h-1 rounded-full bg-foreground/70" />
                    </div>
                  </aside>
                  <div className="border-r border-border bg-background">
                    <div className="flex items-center justify-between border-b border-border px-4 py-3">
                      <span className="text-sm font-semibold">Signal feed</span>
                      <span className="text-[10px] text-muted-foreground">18 rising</span>
                    </div>
                    <div className="border-b border-border px-4 py-3">
                      <div className="rounded-md border border-border px-3 py-2 text-[10px] text-muted-foreground">Search conversations</div>
                    </div>
                    <div className="space-y-2 p-3">
                      {[
                        ["The best products are distribution systems.", "92"],
                        ["AI agents are changing how teams ship.", "86"],
                        ["Your launch loop starts before launch day.", "79"],
                      ].map(([post, score], index) => (
                        <div key={post} className={cn("rounded-md border p-3", index === 0 ? "border-foreground bg-muted/40" : "border-border")}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-2 text-[11px] font-medium">{post}</p>
                            <span className="text-[10px] font-semibold">{score}</span>
                          </div>
                          <p className="mt-2 text-[10px] text-muted-foreground">{index + 12} min ago · high velocity</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="min-w-0 bg-background">
                    <div className="flex items-center justify-between border-b border-border px-4 py-3">
                      <div>
                        <p className="text-sm font-semibold">Conversation intelligence</p>
                        <p className="mt-1 text-[10px] text-muted-foreground">Reply headroom · 72%</p>
                      </div>
                      <span className="rounded-full bg-foreground px-2.5 py-1 text-[10px] font-medium text-background">LIVE</span>
                    </div>
                    <div className="p-5 sm:p-7">
                      <p className="text-xs text-muted-foreground">@productbuilder · 12 min ago</p>
                      <p className="mt-4 max-w-xl text-base font-medium leading-relaxed sm:text-lg">The best products are distribution systems. Build the launch loop before you build the launch.</p>
                      <div className="mt-5 flex flex-wrap gap-2">
                        {["Extend & Elevate", "Counter-Take", "Data / Framework"].map((angle) => (
                          <span key={angle} className="rounded-full border border-border px-3 py-1.5 text-[10px] text-muted-foreground">{angle}</span>
                        ))}
                      </div>
                      <div className="mt-8 rounded-lg border border-border bg-muted/30 p-4">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold">Recommended reply angle</p>
                          <span className="text-[10px] font-medium text-muted-foreground">AI MATCH 94%</span>
                        </div>
                        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Distribution is not a channel you add later. It is part of the product loop from day one.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </a>
            </div>
          </div>
        </AnimatedGroup>
      </div>

      <SignalSummary />

    </div>
  );
}

export default HeroSection;
