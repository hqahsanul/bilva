/**
 * Demo mode — all CRM pages use static fixtures; no backend required.
 * Off by default; opt in with NEXT_PUBLIC_CRM_DEMO_MODE=true.
 */
export function isCrmDemoMode() {
  return process.env["NEXT_PUBLIC_CRM_DEMO_MODE"] === "true";
}
