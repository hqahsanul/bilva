export function Sparkline({
  points,
  color,
}: {
  points: number[];
  color: string;
}) {
  const width = 66;
  const height = 30;
  const max = Math.max(...points);
  const step = width / (points.length - 1);
  const coords = points.map((value, index) => {
    const x = index * step;
    const y = height - 2 - (value / max) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = coords
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.replace(",", " ")}`)
    .join(" ");
  const area = `${line} L${width} ${height} L0 ${height}Z`;
  const gradientId = `spark-${color.replace("#", "")}-${points.length}`;

  return (
    <svg className="absolute right-3 top-[46px] h-[30px] w-[66px]" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.18" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}
