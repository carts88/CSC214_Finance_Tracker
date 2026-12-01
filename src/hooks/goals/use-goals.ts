import {
	type QueryClient,
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type {
	GoalValues,
	ManualContributionValues,
} from "#/database/goals/schemas.goals";
import { addContributionFn } from "#/database/goals/server-fn/add-contribution";
import { addGoalFn } from "#/database/goals/server-fn/add-goal";
import { getGoalsFn } from "#/database/goals/server-fn/get-goals";
import { removeGoalFn } from "#/database/goals/server-fn/remove-goal";

export const goalKeys = {
	list: (accountId: string) => ["goals", accountId] as const,
};

function invalidateGoals(queryClient: QueryClient, accountId: string) {
	return queryClient.invalidateQueries({
		queryKey: goalKeys.list(accountId),
	});
}

/**
 * Loads savings goals for the selected account.
 *
 * @param accountId Account identifier, or undefined until one is selected.
 * @returns The query state and goal data.
 */
export function useGoals(accountId: string | undefined) {
	return useQuery({
		queryKey: goalKeys.list(accountId ?? ""),
		queryFn: accountId ? () => getGoalsFn({ data: { accountId } }) : skipToken,
	});
}

/**
 * Creates or updates a savings goal and refreshes the account's goal list.
 *
 * @param accountId Account whose goal is being saved.
 * @returns The mutation controls and status.
 */
export function useSaveGoal(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (values: GoalValues & { goalId?: string }) =>
			addGoalFn({ data: { ...values, accountId } }),
		onSettled: () => invalidateGoals(queryClient, accountId),
	});
}

/**
 * Removes a savings goal and refreshes the account's goal list.
 *
 * @param accountId Account that owns the goal.
 * @returns The mutation controls and status.
 */
export function useRemoveGoal(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (goalId: string) =>
			removeGoalFn({ data: { accountId, goalId } }),
		onSettled: () => invalidateGoals(queryClient, accountId),
	});
}

/**
 * Adds a manual contribution to a savings goal.
 *
 * @param accountId Account that owns the goal.
 * @returns The mutation controls and status.
 */
export function useAddContribution(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			goalId,
			...values
		}: ManualContributionValues & { goalId: string }) =>
			addContributionFn({ data: { ...values, accountId, goalId } }),
		onSettled: () => invalidateGoals(queryClient, accountId),
	});
}
