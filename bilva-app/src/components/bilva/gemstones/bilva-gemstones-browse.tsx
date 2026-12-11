import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { GEMSTONES_BROWSE } from "@/data/bilva/gemstones";
import styles from "./gemstones.module.css";

export function BilvaGemstonesBrowse({
  config = GEMSTONES_BROWSE,
}: {
  config?: typeof GEMSTONES_BROWSE;
}) {
  return (
    <section className={styles["browse"]} aria-labelledby="gemstones-browse-heading">
      <div className={styles["browseMedia"]}>
        <Image
          src={config.imageSrc}
          alt={config.imageAlt}
          fill
          className="object-cover object-center"
          sizes="(max-width: 1024px) 100vw, 29rem"
        />
      </div>
      <div className={styles["browseBody"]}>
        <h2 id="gemstones-browse-heading" className={styles["browseTitle"]}>
          {config.title}
        </h2>
        <div className={styles["browseChips"]}>
          {config.chips.map((chip) => (
            <Link key={chip.label} href={chip.href} className={styles["browseChip"]}>
              {chip.label}
              <ArrowRight size={14} strokeWidth={2} className={styles["browseChipArrow"]} aria-hidden />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
