import { BilwaLogo } from "@/components/bilwa-logo";

export default function Loading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F3F1EB] text-[#0B5C2E]">
      <div className="flex flex-col items-center gap-5">
        <BilwaLogo size={64} className="shadow-lg shadow-[#0B5C2E]/30" />
        <p className="font-display text-sm font-semibold tracking-[0.28em] text-[#0B5C2E]/80">BILVA</p>
        <span className="h-1 w-24 overflow-hidden rounded-full bg-[#0B5C2E]/15">
          <span className="block h-full w-1/2 animate-pulse rounded-full bg-[#0B5C2E]" />
        </span>
      </div>
    </main>
  );
}