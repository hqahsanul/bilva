import Link from "next/link";
import { ArrowUpRight, Gem, Palette, Scissors } from "lucide-react";

import { GEMSTONES_GUIDE, type GemstoneGuideLink } from "@/data/bilva/gemstones";
import styles from "./gemstones.module.css";

function GuideIcon({ icon }: { icon: GemstoneGuideLink["icon"] }) {
  const className = styles["guideIcon"];
  switch (icon) {
    case "colour":
      return <Palette className={className} strokeWidth={1.75} aria-hidden />;
    case "stone":
      return <Gem className={className} strokeWidth={1.75} aria-hidden />;
    case "cut":
      return <Scissors className={className} strokeWidth={1.75} aria-hidden />;
    case "guide":
      return <ArrowUpRight className={className} strokeWidth={1.75} aria-hidden />;
    default:
      return null;
  }
}

export function BilvaGemstonesGuideBar({
  config = GEMSTONES_GUIDE,
}: {
  config?: typeof GEMSTONES_GUIDE;
}) {
  return (
    <div
      id="gemstone-guide"
      className={styles["guideBar"]}
      role="navigation"
      aria-label="Choosing Gemstones"
    >
      <p className={styles["guideTitle"]}>{config.title}</p>
      <div className={styles["guideLinks"]}>
        {config.links.map((link) => (
          <Link key={link.id} href={link.href} className={styles["guideLink"]}>
            <GuideIcon icon={link.icon} />
            <span>{link.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
