import { cn } from "@/lib/utils";

type BilvaLeavesIconProps = {
  className?: string;
  width?: number;
  height?: number;
  fill?: string;
  opacity?: number;
};

/** Three-leaf Bilva mark from the admin login design. */
export function BilvaLeavesIcon({
  className,
  width = 35,
  height = 30,
  fill = "#0f5a22",
  opacity = 1,
}: BilvaLeavesIconProps) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 64 56"
      fill={fill}
      opacity={opacity}
      aria-hidden="true"
      className={cn(className)}
    >
      <path d="M32 0C41 9 44 19 41 31 36 36 28 36 23 31 20 19 23 9 32 0Z" />
      <path d="M2 24C16 22 28 28 33 41 31 50 21 55 12 52 3 47 0 36 2 24Z" />
      <path d="M62 24C48 22 36 28 31 41 33 50 43 55 52 52 61 47 64 36 62 24Z" />
    </svg>
  );
}
