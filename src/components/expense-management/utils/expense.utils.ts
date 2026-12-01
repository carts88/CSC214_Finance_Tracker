import type { ExpenseRow } from "#/database/expenses/queries.expenses";
import { EXPENSE_CATEGORIES } from "#/database/expenses/schemas.expenses";

/**
 * In the expense form, picking a loan as the category sets the select to
 * `loan:<id>`. On save that becomes `loanId`, and the server stores the
 * loan's name as the category.
 */
const LOAN_OPTION_PREFIX = "loan:";

/** The category select value for a payment toward `loanId`. */
export function loanCategoryValue(loanId: string) {
	return `${LOAN_OPTION_PREFIX}${loanId}`;
}

/** The loan id a category select value stands for, or null for a category. */
export function loanIdFromCategoryValue(value: string): string | null {
	return value.startsWith(LOAN_OPTION_PREFIX)
		? value.slice(LOAN_OPTION_PREFIX.length)
		: null;
}

/**
 * The preset categories, plus the expense's own one if it isn't a preset,
 * followed by one "Loan payment" option per loan.
 *
 * @param current the category of the expense being edited, if any
 * @param loans the account's loans, offered as loan-payment categories
 * @param currentLoan the loan the edited expense pays toward, if any; kept
 *   as an option even when it isn't in `loans` (e.g. already paid off)
 */
export function categoryOptions(
	current?: string,
	loans: readonly { id: string; name: string }[] = [],
	currentLoan?: { id: string; name: string },
) {
	const categories: string[] = [...EXPENSE_CATEGORIES];
	if (!currentLoan && current && !categories.includes(current)) {
		categories.push(current);
	}
	const loanOptions = [...loans];
	if (currentLoan && !loans.some((loan) => loan.id === currentLoan.id)) {
		loanOptions.push(currentLoan);
	}
	return [
		...categories.map((category) => ({ value: category, label: category })),
		...loanOptions.map((loan) => ({
			value: loanCategoryValue(loan.id),
			label: `Loan payment: ${loan.name}`,
		})),
	];
}

/** The values that re-save `expense` exactly as it was (used by Undo). */
export function expenseRestoreValues(expense: ExpenseRow) {
	return {
		expenseId: expense.id,
		amount: expense.amount,
		occurredOn: expense.occurred_on,
		category: expense.category,
		description: expense.description,
		frequency: expense.frequency,
		endDate: expense.end_date,
		loanId: expense.loan_id,
	};
}
