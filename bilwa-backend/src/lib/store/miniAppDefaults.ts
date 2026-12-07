export const DEFAULT_EVENT_RSVP_OPTIONS = ["Going", "Maybe", "Can't make it"] as const;

export function resolveMiniAppOptions(
  type: string,
  options?: Array<{ id?: string; label: string; correct?: boolean }>,
) {
  if (type === "event_rsvp" && (!options || options.length === 0)) {
    return DEFAULT_EVENT_RSVP_OPTIONS.map((label) => ({ label }));
  }
  return options ?? [];
}
