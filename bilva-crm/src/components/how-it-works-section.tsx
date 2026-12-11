import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  BarChart3,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Gauge,
  MessageSquare,
  PenLine,
  Radio,
  Radar,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    step: "01",
    icon: Radio,
    related: [Users, Radar, Gauge],
    title: "Calibrate Your Radar",
    description:
      "Select priority creators, competitors, VC accounts, or niche topic keywords. Bilva benchmarks each author's baseline interaction velocity.",
    badge: "Under 2 mins",
  },
  {
    step: "02",
    icon: Zap,
    related: [Radio, Gauge, BellRing],
    title: "Detect The Velocity Break",
    description:
      "When a post surges 3×–8× above its author's normal pace, Bilva flags an early breakout event before the thread becomes overcrowded.",
    badge: "15–45 min window",
  },
  {
    step: "03",
    title: "Choose A Voice-Matched Angle",
    icon: MessageSquare,
    related: [PenLine, MessageSquare, BarChart3],
    description:
      "Pick from 3 high-impact reply angles tailored to your voice: Extend & Elevate, Counter-Take, or Data/Framework. No generic bot filler.",
    badge: "1-Click AI Crafting",
  },
  {
    step: "04",
    icon: TrendingUp,
    related: [MessageSquare, BarChart3, TrendingUp],
    title: "Secure Top Placement & Growth",
    description:
      "Dispatch seamlessly to X. By arriving early with genuine substance, you secure the coveted #1–#3 comment spot and capture compounding impressions.",
    badge: "Up to 22× Reach",
  },
];

function WorkflowVisual({
  icon: CenterIcon,
}: {
  icon: typeof Radio;
}) {
  const nodes = [
    { icon: PenLine, position: "left-[19.5%] top-[22%]" },
    { icon: BellRing, position: "left-[28.4%] top-[50%]" },
    { icon: Gauge, position: "left-[63.8%] top-[17%]" },
    { icon: MessageSquare, position: "left-[85.1%] top-[50%]" },
    { icon: BarChart3, position: "left-[50%] top-[87.8%]" },
    { icon: TrendingUp, position: "left-[81.6%] top-[82.9%]" },
  ];

  return (
    <div className="relative flex aspect-[564/410] items-center justify-center overflow-hidden rounded-t-2xl bg-muted/40">
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: "radial-gradient(circle, var(--color-foreground) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full text-border"
        viewBox="0 0 564 410"
        fill="none"
        aria-hidden="true"
      >
        {[
          "M 270 205 V 105 Q 270 90 255 90 H 110",
          "M 294 205 V 85 Q 294 70 309 70 H 360",
          "M 250 205 H 160",
          "M 314 205 H 480",
          "M 282 205 V 360",
          "M 314 215 V 325 Q 314 340 329 340 H 460",
        ].map((path, index) => (
          <g key={path}>
            <path d={path} stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
            <motion.path
              d={path}
              stroke={`url(#bilva-flow-${index})`}
              strokeWidth="2"
              strokeDasharray="40 160"
              initial={{ strokeDashoffset: 200 }}
              animate={{ strokeDashoffset: -200 }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "linear",
                delay: index * 0.15,
              }}
            />
            <defs>
              <linearGradient id={`bilva-flow-${index}`} gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="transparent" />
                <stop offset="50%" stopColor="var(--color-foreground)" stopOpacity="0.7" />
                <stop offset="100%" stopColor="transparent" />
              </linearGradient>
            </defs>
          </g>
        ))}
      </svg>
      <div className="relative z-10 flex h-16 w-16 animate-pulse items-center justify-center rounded-2xl border border-border/30 bg-background text-foreground shadow-xl">
        <CenterIcon className="h-7 w-7" strokeWidth={1.6} />
      </div>
      {nodes.map(({ icon: Icon, position }, index) => (
        <div
          key={index}
          className={cn(
            "absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl border border-border/30 bg-background/90 text-muted-foreground shadow-sm transition-transform hover:scale-105 sm:h-14 sm:w-14",
            position,
          )}
        >
          <Icon className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.7} />
        </div>
      ))}
    </div>
  );
}

export function HowItWorksSection({ className }: { className?: string }) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const slideTimer = window.setInterval(() => {
      setActiveStep((current) => (current + 1) % STEPS.length);
    }, 5000);

    return () => window.clearInterval(slideTimer);
  }, []);

  return (
    <section
      id="how-it-works"
      className={cn("relative z-10 w-full px-6 py-24 sm:py-32 border-t border-border", className)}
    >
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200/60 bg-neutral-50/50 px-4 py-1.5 dark:border-neutral-700/50 dark:bg-neutral-900/40">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            <span className="text-xs font-medium tracking-tight text-primary">
              The Workflow
            </span>
          </div>

          <h2 className="mt-6 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Stop arriving after the crowd.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            A precise 4-step loop designed to turn algorithmic timing into compounding distribution.
          </p>
        </div>

        <div className="mx-auto mt-16 max-w-4xl overflow-hidden rounded-2xl border border-border/20 bg-card shadow-xl shadow-primary/5">
          <WorkflowVisual icon={Radar} />
          <div className="overflow-hidden">
            <div
              className="flex transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${activeStep * 100}%)` }}
            >
              {STEPS.map((item) => (
                <article key={item.step} className="w-full shrink-0 p-6 sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-primary">{item.step}</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-border/30 px-6 py-4 sm:px-8">
            <div className="flex gap-1.5">
              {STEPS.map((step, index) => (
                <button
                  key={step.step}
                  type="button"
                  aria-label={`Show step ${index + 1}`}
                  onClick={() => setActiveStep(index)}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    index === activeStep ? "w-7 bg-foreground" : "w-1.5 bg-border",
                  )}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous step"
                onClick={() => setActiveStep((activeStep - 1 + STEPS.length) % STEPS.length)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-muted"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next step"
                onClick={() => setActiveStep((activeStep + 1) % STEPS.length)}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-foreground text-background transition-colors hover:bg-foreground/85"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HowItWorksSection;
