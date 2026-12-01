import {
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { ExpenseRow } from "#/database/expenses/queries.expenses";
import {
	isSubscription,
	type SubscriptionValues,
	subscriptionToExpense,
} from "#/database/expenses/schemas.expenses";
import { addExpenseFn } from "#/database/expenses/server-fn/add-expense";
import { getExpensesFn } from "#/database/expenses/server-fn/get-expenses";
import {
	expenseKeys,
	invalidateExpenses,
	useRemoveExpense,
	useStopRecurringExpense,
} from "#/hooks/expenses/use-expenses";

/**
 * Picks the subscriptions out of an account's expenses: ones still renewing
 * first (soonest renewal first), then ended ones, each group by name.
 */
function selectSubscriptions(expenses: ExpenseRow[]): ExpenseRow[] {
	return expenses.filter(isSubscription).sort((a, b) => {
		const aEnded = a.next_occurrence === null;
		const bEnded = b.next_occurrence === null;
		if (aEnded !== bEnded) return aEnded ? 1 : -1;
		const byDate = (a.next_occurrence ?? "").localeCompare(
			b.next_occurrence ?? "",
		);
		return byDate || subscriptionName(a).localeCompare(subscriptionName(b));
	});
}

/** A subscription's display name (stored as the expense's description). */
export function subscriptionName(expense: ExpenseRow): string {
	return expense.description || expense.category;
}

/**
 * The account's subscriptions. Shares the expense list's cache entry, so it
 * costs no extra request and stays in sync with expense edits.
 */
export function useSubscriptions(accountId: string | undefined) {
	return useQuery({
		queryKey: expenseKeys.list(accountId ?? ""),
		queryFn: accountId
			? () => getExpensesFn({ data: { accountId } })
			: skipToken,
		select: selectSubscriptions,
	});
}

/** Creates or updates a subscription (stored as a repeating expense). */
export function useSaveSubscription(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			subscriptionId,
			...values
		}: SubscriptionValues & { subscriptionId?: string }) =>
			addExpenseFn({
				data: {
					...subscriptionToExpense(values),
					accountId,
					expenseId: subscriptionId,
				},
			}),
		onSettled: () => invalidateExpenses(queryClient, accountId),
	});
}

/** Cancels a subscription: ends its series today, keeping past charges. */
export const useCancelSubscription = useStopRecurringExpense;

/** Deletes a subscription along with all of its past charges. */
export const useRemoveSubscription = useRemoveExpense;
