import {
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { SubscriptionValues } from "#/database/subscriptions/schemas.subscriptions";
import { cancelSubscriptionFn } from "#/database/subscriptions/server-fn/cancel-subscription";
import { getSubscriptionsFn } from "#/database/subscriptions/server-fn/get-subscriptions";
import { removeSubscriptionFn } from "#/database/subscriptions/server-fn/remove-subscription";
import { saveSubscriptionFn } from "#/database/subscriptions/server-fn/save-subscription";

export const subscriptionKeys = {
	list: (accountId: string) => ["subscriptions", accountId] as const,
};

/** Invalidates the cached subscription list for the specified account. */
function invalidateSubscriptions(
	queryClient: ReturnType<typeof useQueryClient>,
	accountId: string,
) {
	return queryClient.invalidateQueries({
		queryKey: subscriptionKeys.list(accountId),
	});
}

/**
 * Loads subscriptions for the selected account.
 *
 * @param accountId Account identifier, or undefined until an account is selected.
 * @returns The query state and subscription data for the account.
 */
export function useSubscriptions(accountId: string | undefined) {
	return useQuery({
		queryKey: subscriptionKeys.list(accountId ?? ""),
		queryFn: accountId
			? () => getSubscriptionsFn({ data: { accountId } })
			: skipToken,
	});
}

/**
 * Creates or updates a subscription and refreshes the account's list.
 *
 * @param accountId Account whose subscription is being saved.
 * @returns The mutation controls and status.
 */
export function useSaveSubscription(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (values: SubscriptionValues & { subscriptionId?: string }) =>
			saveSubscriptionFn({ data: { ...values, accountId } }),
		onSettled: () => invalidateSubscriptions(queryClient, accountId),
	});
}

/**
 * Marks a subscription as canceled and refreshes the account's list.
 *
 * @param accountId Account that owns the subscription.
 * @returns The mutation controls and status.
 */
export function useCancelSubscription(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (subscriptionId: string) =>
			cancelSubscriptionFn({ data: { accountId, subscriptionId } }),
		onSettled: () => invalidateSubscriptions(queryClient, accountId),
	});
}

/**
 * Permanently removes a subscription and refreshes the account's list.
 *
 * @param accountId Account that owns the subscription.
 * @returns The mutation controls and status.
 */
export function useRemoveSubscription(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (subscriptionId: string) =>
			removeSubscriptionFn({ data: { accountId, subscriptionId } }),
		onSettled: () => invalidateSubscriptions(queryClient, accountId),
	});
}
