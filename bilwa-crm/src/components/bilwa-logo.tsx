import * as React from "react";
import { cn } from "@/lib/utils";

export interface BilwaLogoProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Size in pixels (both width and height). Defaults to 38. */
  size?: number;
}

/**
 * Bilva mark — rounded square with a B.
 */
export function BilwaLogo({
  size = 38,
  className,
  style,
  ...props
}: BilwaLogoProps) {
  return (
    <div
      className={cn(
        "relative flex shrink-0 select-none items-center justify-center rounded-[28%] bg-[#0B5C2E] text-white shadow-lg shadow-[#0B5C2E]/25 transition-transform",
        className,
      )}
      style={{
        width: size,
        height: size,
        ...style,
      }}
      aria-label="Bilva Logo"
      {...props}
    >
      <span className="font-display font-bold leading-none" style={{ fontSize: Math.round(size * 0.52) }}>
        B
      </span>
    </div>
  );
}

export default BilwaLogo;