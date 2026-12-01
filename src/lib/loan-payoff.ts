export interface LoanPayoffEstimate {
	months: number | null;
	totalInterest: number | null;
}

/**
 * Estimates a fixed monthly payment schedule using monthly interest
 * compounding. Values are whole cents and APR is a decimal (0.0525 = 5.25%).
 * A null result means the payment cannot cover monthly interest.
 */
export function estimateLoanPayoff({
	balance,
	annualInterestRate,
	monthlyPayment,
}: {
	balance: number;
	annualInterestRate: number;
	monthlyPayment: number;
}): LoanPayoffEstimate {
	if (balance <= 0) return { months: 0, totalInterest: 0 };

	const monthlyRate = annualInterestRate / 12;
	let remaining = balance;
	let totalInterest = 0;

	for (let month = 1; month <= 1200; month += 1) {
		const interest = Math.round(remaining * monthlyRate);
		if (monthlyPayment <= interest) {
			return { months: null, totalInterest: null };
		}
		totalInterest += interest;
		remaining -= Math.min(remaining, monthlyPayment - interest);
		if (remaining <= 0) return { months: month, totalInterest };
	}

	return { months: null, totalInterest: null };
}
