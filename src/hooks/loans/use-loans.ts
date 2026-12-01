import {
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { LoanValues } from "#/database/loans/schemas.loans";
import { getLoansFn } from "#/database/loans/server-fn/get-loans";
import { removeLoanFn } from "#/database/loans/server-fn/remove-loan";
import { saveLoanFn } from "#/database/loans/server-fn/save-loan";
import { invalidateExpenses } from "#/hooks/expenses/use-expenses";

export const loanKeys = {
	list: (accountId: string) => ["loans", accountId] as const,
};

/**
 * Loads loans for the selected account.
 *
 * @param accountId Account identifier, or undefined until an account is selected.
 * @returns The query state and loan data for the account.
 */
export function useLoans(accountId: string | undefined) {
	return useQuery({
		queryKey: loanKeys.list(accountId ?? ""),
		queryFn: accountId ? () => getLoansFn({ data: { accountId } }) : skipToken,
	});
}

/**
 * Creates or updates a loan, then refetches loans and everything that uses
 * them: renaming a loan renames its payments' category, and loan balances
 * feed the dashboard and reports.
 *
 * @param accountId Account whose loan is being saved.
 * @returns The mutation controls and status.
 */
export function useSaveLoan(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (values: LoanValues & { loanId?: string }) =>
			saveLoanFn({ data: { ...values, accountId } }),
		onSettled: () => invalidateExpenses(queryClient, accountId),
	});
}

/**
 * Removes a loan, then refetches loans, expenses (its payments are unlinked),
 * the dashboard and reports.
 *
 * @param accountId Account that owns the loan.
 * @returns The mutation controls and status.
 */
export function useRemoveLoan(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (loanId: string) =>
			removeLoanFn({ data: { accountId, loanId } }),
		onSettled: () => invalidateExpenses(queryClient, accountId),
	});
}
