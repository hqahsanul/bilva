export function addMonths(d: Date, months: number) {
  const next = new Date(d);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

export function parsePartnershipDate(input: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return new Date(`${input.trim()}T00:00:00.000Z`);
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid date");
  return d;
}

export function resolveEndsAt(startsAt: Date, endsAt?: string, termMonths?: number): Date {
  if (endsAt) return parsePartnershipDate(endsAt);
  if (termMonths != null && termMonths > 0) return addMonths(startsAt, termMonths);
  throw new Error("End date or term length is required");
}
