import type { Frequency } from "#/database/schemas.recurrence";
import { nthOccurrence } from "#/lib/utils/helpers/recurrence";

/** A loan payment: an expense linked to a loan. */
export interface LoanPayment {
	id: string;
	/** Whole cents per occurrence. */
	amount: number;
	/** 'YYYY-MM-DD': the payment date, or the first one if repeating. */
	occurredOn: string;
	frequency: Frequency;
	/** 'YYYY-MM-DD' last date a repeating payment may occur, or null. */
	endDate: string | null;
}

/** How a loan's payments are changed so they stop at its balance. */
export interface LoanPaymentAdjustments {
	/** Repeating payments that stop early: new end date by expense id. */
	endDates: { id: string; endDate: string }[];
	/** Repeating payments with no occurrence left before the payoff. */
	removed: string[];
	/**
	 * A one-off for the amount left when the next repeating payment would be
	 * more than that, due on that payment's date. Saved as an ordinary
	 * expense with the details of the series `forId`.
	 */
	finalPayment: { forId: string; amount: number; occurredOn: string } | null;
}

export type LoanPaymentPlan =
	| ({ ok: true } & LoanPaymentAdjustments)
	| {
			ok: false;
			/**
			 * too_large: the payment being saved is more than what's left on its
			 * date (`max`; 0 means the loan is paid off by then).
			 * blocked: another one-off payment, later on, would no longer fit.
			 */
			reason: "too_large";
			max: number;
	  }
	| { ok: false; reason: "blocked"; blocking: LoanPayment };

interface Occurrence {
	payment: LoanPayment;
	date: string;
}

/**
 * Fits a loan's payments to its balance, going through them in date order:
 *
 * - A one-off payment can be at most what's left on its date. One-offs are
 *   never changed: if one no longer fits, the plan fails.
 * - A repeating payment stops once the loan is paid off. Its last occurrence
 *   is the last one that fits; if some balance is left that's smaller than a
 *   full payment, a final one-off for exactly that is added on the next
 *   occurrence's date. A repeating payment that wouldn't occur at all before
 *   the payoff is removed.
 *
 * So a lump-sum payment pays the loan off on its date, and any repeating
 * payments (e.g. autopay) stop there.
 *
 * @param balance the loan's balance before any recorded payments, in cents
 * @param payments every payment toward the loan, including the one being
 *   saved
 * @param savingId the payment being saved, which must keep at least one
 *   occurrence; null when re-fitting after the loan itself changed
 */
export function planLoanPayments(
	balance: number,
	payments: readonly LoanPayment[],
	savingId: string | null,
): LoanPaymentPlan {
	// A repeating payment can't keep more than balance / amount occurrences,
	// so one more than that is enough to find where it stops.
	const occurrences: Occurrence[] = [];
	for (const payment of payments) {
		if (payment.frequency === "never") {
			occurrences.push({ payment, date: payment.occurredOn });
			continue;
		}
		const series = {
			occurred_on: payment.occurredOn,
			frequency: payment.frequency,
			end_date: null,
		};
		const limit = Math.ceil(balance / payment.amount) + 1;
		for (let n = 0; n < limit; n++) {
			const date = nthOccurrence(series, n);
			if (payment.endDate && date > payment.endDate) break;
			occurrences.push({ payment, date });
		}
	}
	// By date; on the same day one-offs go first, as they can't be trimmed.
	occurrences.sort(
		(a, b) =>
			a.date.localeCompare(b.date) ||
			Number(a.payment.frequency !== "never") -
				Number(b.payment.frequency !== "never") ||
			a.payment.id.localeCompare(b.payment.id),
	);

	let remaining = balance;
	const lastKept = new Map<string, string>();
	const stopped = new Set<string>();
	let finalPayment: LoanPaymentAdjustments["finalPayment"] = null;

	for (const { payment, date } of occurrences) {
		if (payment.frequency === "never") {
			if (payment.amount > remaining) {
				return payment.id === savingId
					? { ok: false, reason: "too_large", max: remaining }
					: { ok: false, reason: "blocked", blocking: payment };
			}
			remaining -= payment.amount;
			continue;
		}

		if (stopped.has(payment.id)) continue;
		if (payment.amount <= remaining) {
			remaining -= payment.amount;
			lastKept.set(payment.id, date);
			continue;
		}

		// Paid off (or nearly): this series stops before this occurrence.
		stopped.add(payment.id);
		if (!lastKept.has(payment.id)) {
			if (payment.id === savingId) {
				return { ok: false, reason: "too_large", max: remaining };
			}
			continue; // removed below; leaves the rest for other payments
		}
		if (remaining > 0 && !finalPayment) {
			finalPayment = { forId: payment.id, amount: remaining, occurredOn: date };
			remaining = 0;
		}
	}

	const endDates: LoanPaymentAdjustments["endDates"] = [];
	const removed: string[] = [];
	for (const id of stopped) {
		const end = lastKept.get(id);
		if (end) endDates.push({ id, endDate: end });
		else removed.push(id);
	}
	return { ok: true, endDates, removed, finalPayment };
}
