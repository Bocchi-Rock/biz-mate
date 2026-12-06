/** Format a 2-decimal monetary string for display without performing float arithmetic. */
export function formatMoney(amount: string, currency = "LKR"): string {
  const trimmed = amount.trim();
  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [wholePart = "0", fracPart = "00"] = unsigned.split(".");
  const groupedWhole = wholePart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const paddedFrac = `${fracPart}00`.slice(0, 2);
  return `${negative ? "-" : ""}${currency} ${groupedWhole}.${paddedFrac}`;
}
