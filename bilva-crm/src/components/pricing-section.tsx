"use client";

import { Check, ArrowRight, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const PERKS = [
  "Monitor up to 50 curated VIP X accounts",
  "Real-time velocity breakout detection",
  "Reply headroom saturation scoring",
  "3 AI voice-matched angle generation modes",
  "1-Click mobile and desktop X dispatch",
  "Telegram & Discord webhook alert channels",
  "100% human-in-the-loop (TOS compliant, no auto-bots)",
  "Outcome & profile impression analytics",
];

export function PricingSection({ className }: { className?: string }) {
  return (
    <section
      id="pricing"
      className={cn("relative z-10 w-full px-6 py-24 sm:py-32 border-t border-border", className)}
    >
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200/60 bg-neutral-50/50 px-4 py-1.5 dark:border-neutral-700/50 dark:bg-neutral-900/40">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            <span className="text-xs font-medium tracking-tight text-primary">
              Simple Creator Pricing
            </span>
          </div>

          <h2 className="mt-6 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Less than the cost of one coffee run.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            One transparent tier. Everything you need to capture top-reply algorithmic reach every single day.
          </p>
        </div>

        {/* Pricing Card */}
        <div className="mx-auto mt-16 max-w-3xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-primary/5">
          <div className="grid md:grid-cols-[1.1fr_1fr]">
            {/* Left Col: Plan & Price */}
            <div className="flex flex-col justify-between border-b border-border p-8 sm:p-10 md:border-b-0 md:border-r">
              <div>
                <h3 className="mt-0 font-display text-2xl font-bold text-foreground">
                  Pro Radar Access
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Full velocity detection engine, instant alerts, and unlimited voice-matched reply crafting.
                </p>

                <div className="mt-8 flex items-baseline gap-2">
                  <span className="font-display text-5xl font-extrabold tracking-tight text-foreground sm:text-6xl">
                    $10
                  </span>
                  <span className="text-sm font-medium text-muted-foreground">/ month</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Billed monthly • Cancel anytime with one click
                </p>
              </div>

              <div id="signup" className="mt-8 border-t border-border pt-6">
                <a
                  href="/signup"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-6 text-xs font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-xl active:scale-[0.98] sm:text-sm"
                >
                  Try Bilva
                  <ArrowRight className="h-4 w-4" />
                </a>
                <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-primary" /> 14-day free trial
                  </span>
                  <span>•</span>
                  <span>No card required today</span>
                </div>
              </div>
            </div>

            {/* Right Col: Perks Checklist */}
            <div className="flex flex-col justify-between bg-muted/20 p-8 sm:p-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Everything Included
                </p>
                <ul className="mt-5 space-y-3">
                  {PERKS.map((perk) => (
                    <li key={perk} className="flex items-start gap-3 text-xs leading-relaxed text-foreground sm:text-sm">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 rounded-xl border border-border bg-background p-4 text-[11px] leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground">Why 100% human-in-the-loop?</span> X algorithms penalize automated bot spam. Bilva gives you supersonic timing while keeping your authentic human voice intact.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default PricingSection;
