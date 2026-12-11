import {
  Radar,
  Gauge,
  Users2,
  BellRing,
  ExternalLink,
  BarChart3,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Feature = {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  description: string;
};

const features: Feature[] = [
  {
    icon: Radar,
    label: "Velocity Detection",
    description: "Monitors author-relative momentum. Spots when a tweet spikes 4× above normal pace.",
  },
  {
    icon: Gauge,
    label: "Reply Headroom Score",
    description: "Evaluates thread saturation so your reply isn't buried under 400 existing replies.",
  },
  {
    label: "3 Voice-Matched Angles",
    description: "Generates high-signal perspectives: Extend & Elevate, Counter-Take, or Data/Framework.",
  },
  {
    icon: Users2,
    label: "Custom Watchlists",
    description: "Curate priority feeds: tech founders, VC investors, AI researchers, or niche creators.",
  },
  {
    icon: BellRing,
    label: "Instant Sub-60s Alerts",
    description: "Receive push notifications via Telegram, Discord webhooks, or browser alerts immediately.",
  },
  {
    icon: ExternalLink,
    label: "1-Click X Dispatch",
    description: "Seamlessly open the pre-filled compose window in the X mobile app or desktop browser.",
  },
  {
    icon: BarChart3,
    label: "ROI & Impact Analytics",
    description: "Track reply impressions, top placement rate, profile clicks, and follower lift automatically.",
  },
  {
    icon: ShieldCheck,
    label: "Human-reviewed workflow",
    description: "Bilva prepares suggestions; you review, edit, copy, and post them yourself.",
  },
];

function Cross({ className }: { className?: string }) {
  return (
    <Plus
      className={cn(
        "absolute z-10 hidden h-4 w-4 -translate-x-1/2 -translate-y-1/2 text-muted-foreground/50 sm:block",
        className
      )}
      strokeWidth={1.5}
      aria-hidden="true"
    />
  );
}

export function Features({ className }: { className?: string }) {
  return (
    <section id="features" className={cn("relative z-10 w-full px-6 py-24 sm:py-32", className)}>
      <div className="mx-auto max-w-5xl text-center">
        {/* Subtle pill tag */}
        <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200/60 bg-neutral-50/50 px-4 py-1.5 dark:border-neutral-700/50 dark:bg-neutral-900/40">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          <span className="text-xs font-medium tracking-tight text-primary">
            Engineered for the 15–45 min window
          </span>
        </div>

        <h2 className="mt-6 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          Everything you need to lead the conversation.
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Velocity triggers, reply headroom analytics, and intelligent draft angles, unified into one private command radar.
        </p>
      </div>

      <div className="relative mx-auto mt-16 max-w-5xl">
        {/* Plus crosshairs at grid intersections (4 cols x 2 rows) */}
        <Cross className="left-1/4 top-1/2" />
        <Cross className="left-2/4 top-1/2" />
        <Cross className="left-3/4 top-1/2" />

        <div className="grid grid-cols-2 grid-rows-2 gap-px border border-border bg-border sm:grid-cols-4">
          {features.map((feature) => (
            <div
              key={feature.label}
              className="group flex flex-col items-start gap-4 bg-background p-7 transition-colors hover:bg-muted/50 sm:p-8"
            >
              {feature.icon && (
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-muted/40 transition-colors group-hover:border-primary/40 group-hover:bg-primary/10">
                  <feature.icon
                    className="h-5 w-5 text-primary transition-transform duration-200 group-hover:scale-110"
                    strokeWidth={1.75}
                  />
                </div>
              )}
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                  {feature.label}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Features;
