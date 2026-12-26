import type { PayrollRun } from "./types";

export const people = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;
export const whoName = (who: PayrollRun["created_by"]) => who?.name || "Deleted user";
export const amberBox = "space-y-2 rounded-lg border border-amber-600/40 bg-amber-50 p-4 text-sm md:px-6";
// `unconfirmed` stops nothing: some payments are only taking longer than a day.
export const holdTitle = ({ code }: NonNullable<PayrollRun["hold"]>) => code === "unconfirmed" ? "Some payments are not confirmed yet" : "Paying is on hold";
// Money has started to move, or has moved.
export const isPayingOrPaid = ({ status }: PayrollRun) => ["paying", "paid", "part_paid"].includes(status);
