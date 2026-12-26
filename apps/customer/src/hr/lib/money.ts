// Amounts travel as whole kobo. Typed text is read digit by digit and never through a decimal number, so ₦0.29 is
// always 29 kobo. Percentages work the same way: "12.5" is 1,250 basis points. Null means the text isn't an amount the
// server takes: it stops at ₦1,000,000,000 unless a field says otherwise.
const MAX_MINOR = 100_000_000_000;
export const toMinor = (text: string, max = MAX_MINOR): number | null => {
  const match = /^(\d{1,11})(?:\.(\d{0,2}))?$/.exec(text.replace(/[₦,\s]/g, ""));
  const minor = match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) : null;
  return minor !== null && minor <= max ? minor : null;
};
// Back to text for an input: 35000000 is "350,000" and 35000050 is "350,000.50".
export const fromMinor = (minor: number) => {
  const rest = minor % 100;
  return `${((minor - rest) / 100).toLocaleString("en-NG")}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
};

export type Split = { basic: number; housing: number; transport: number; other: number };
export const splitParts = [["basic", "Basic"], ["housing", "Housing"], ["transport", "Transport"], ["other", "Other"]] as const;
// Same rule as the server: each part is rounded down to a kobo and basic takes what is left, so the parts always add up.
export const splitGross = (gross: number, split: Split): Split => {
  const share = (points: number) => Math.floor((gross * points) / 10000);
  const housing = share(split.housing), transport = share(split.transport), other = share(split.other);
  return { basic: gross - housing - transport - other, housing, transport, other };
};
