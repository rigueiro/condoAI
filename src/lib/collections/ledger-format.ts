export function quotaDueDate(monthYear: string): string {
  return `${monthYear}-08`;
}

function formatYearSequence(prefix: string, year: number, sequence: number) {
  return `${prefix}-${year}-${String(sequence).padStart(4, "0")}`;
}

export function formatReceiptNumber(year: number, sequence: number): string {
  return formatYearSequence("RCP", year, sequence);
}

export function formatCertificateNumber(
  year: number,
  sequence: number,
): string {
  return formatYearSequence("CD", year, sequence);
}

export function formatAgreementNumber(year: number, sequence: number): string {
  return formatYearSequence("AP", year, sequence);
}

export function nextSequence(
  seqByYear: Record<string, number> | undefined,
  year: number,
): { sequence: number; seqByYear: Record<string, number> } {
  const current = seqByYear ?? {};
  const key = String(year);
  const sequence = (current[key] ?? 0) + 1;
  return { sequence, seqByYear: { ...current, [key]: sequence } };
}

export function yearFromDate(date: string): number {
  const year = Number(date.slice(0, 4));
  return Number.isFinite(year) ? year : new Date().getFullYear();
}
