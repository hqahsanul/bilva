import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const MAIN_LOGO = "/images/brand/sri-bilva-main-logo.png";

export interface BilwaLogoProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Height in pixels. Defaults to 48. */
  size?: number;
}

/**
 * Sri Bilva Main Logo — used across CRM login, shell, and loading states.
 */
export function BilwaLogo({
  size = 48,
  className,
  style,
  ...props
}: BilwaLogoProps) {
  return (
    <div
      className={cn("relative flex shrink-0 select-none items-center", className)}
      style={{
        height: size,
        width: "auto",
        ...style,
      }}
      aria-label="Sri Bilva Jewels"
      {...props}
    >
      <Image
        src={MAIN_LOGO}
        alt="Sri Bilva Jewels"
        width={size}
        height={size}
        className="h-full w-auto object-contain"
        priority
        unoptimized
      />
    </div>
  );
}

export default BilwaLogo;
