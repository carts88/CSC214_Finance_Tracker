import {
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { AccountMemberRow } from "#/database/accounts/queries.accounts";
import type { MembershipRole } from "#/database/accounts/roles";
import { addAccountMemberFn } from "#/database/accounts/server-fn/add-account-member";
import { createBusinessAccountFn } from "#/database/accounts/server-fn/create-business-account";
import { createBusinessInvitationFn } from "#/database/accounts/server-fn/create-business-invitation";
import { deleteBusinessAccountFn } from "#/database/accounts/server-fn/delete-business-account";
import { getAccountMembersFn } from "#/database/accounts/server-fn/get-account-members";
import { getBusinessInvitationsFn } from "#/database/accounts/server-fn/get-business-invitations";
import { removeAccountMemberFn } from "#/database/accounts/server-fn/remove-account-member";
import { revokeBusinessInvitationFn } from "#/database/accounts/server-fn/revoke-business-invitation";
import { setOpeningCashBalanceFn } from "#/database/accounts/server-fn/set-opening-cash-balance";
import { updateBusinessAccountFn } from "#/database/accounts/server-fn/update-business-account";
import { accountKeys } from "#/hooks/accounts/use-my-accounts";
import { dashboardKeys } from "#/hooks/dashboard/use-dashboard";
import { reportKeys } from "#/hooks/reports/use-report";

const memberKeys = {
	list: (accountId: string) => ["account-members", accountId] as const,
};
const invitationKeys = {
	list: (accountId: string) => ["business-invitations", accountId] as const,
};

/** Invalidates account queries after an account-level mutation. */
function invalidateAccounts(queryClient: ReturnType<typeof useQueryClient>) {
	return queryClient.invalidateQueries({ queryKey: accountKeys.all });
}

/**
 * Creates a business account and refreshes the account list.
 *
 * @returns The mutation controls and status.
 */
export function useCreateBusinessAccount() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: {
			name: string;
			baseCurrency: string;
			legalName?: string;
			taxId?: string;
		}) => createBusinessAccountFn({ data }),
		onSuccess: () => invalidateAccounts(queryClient),
	});
}

/**
 * Loads members for the selected account.
 *
 * @param accountId Account identifier, or undefined until one is selected.
 * @returns The query state and member data.
 */
export function useAccountMembers(accountId: string | undefined) {
	return useQuery({
		queryKey: memberKeys.list(accountId ?? ""),
		queryFn: accountId
			? () => getAccountMembersFn({ data: { accountId } })
			: skipToken,
		enabled: Boolean(accountId),
	});
}

/**
 * Loads outstanding business invitations for the selected account.
 *
 * @param accountId Account identifier, or undefined until one is selected.
 * @returns The query state and invitation data.
 */
export function useBusinessInvitations(accountId: string | undefined) {
	return useQuery({
		queryKey: invitationKeys.list(accountId ?? ""),
		queryFn: accountId
			? () => getBusinessInvitationsFn({ data: { accountId } })
			: skipToken,
		enabled: Boolean(accountId),
	});
}

/**
 * Creates an invitation to join a business account.
 *
 * @param accountId Account the invitee may join.
 * @returns The mutation controls and status.
 */
export function useCreateBusinessInvitation(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: {
			email: string;
			role: Exclude<MembershipRole, "owner">;
		}) => createBusinessInvitationFn({ data: { ...data, accountId } }),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: invitationKeys.list(accountId),
			}),
	});
}

/**
 * Revokes an outstanding invitation to a business account.
 *
 * @param accountId Account associated with the invitation.
 * @returns The mutation controls and status.
 */
export function useRevokeBusinessInvitation(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (invitationId: string) =>
			revokeBusinessInvitationFn({ data: { accountId, invitationId } }),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: invitationKeys.list(accountId),
			}),
	});
}

/**
 * Adds an existing user as a member of a business account.
 *
 * @param accountId Account to which the member is added.
 * @returns The mutation controls and status.
 */
export function useAddAccountMember(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: {
			email: string;
			role: Exclude<MembershipRole, "owner">;
		}) => addAccountMemberFn({ data: { ...data, accountId } }),
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: memberKeys.list(accountId) }),
	});
}

/**
 * Removes a member from a business account.
 *
 * @param accountId Account from which the member is removed.
 * @returns The mutation controls and status.
 */
export function useRemoveAccountMember(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (userId: string) =>
			removeAccountMemberFn({ data: { accountId, userId } }),
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: memberKeys.list(accountId) }),
	});
}

/**
 * Updates a business account's name and base currency.
 *
 * @param accountId Account to update.
 * @returns The mutation controls and status.
 */
export function useUpdateBusinessAccount(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (data: { name: string; baseCurrency: string }) =>
			updateBusinessAccountFn({ data: { ...data, accountId } }),
		onSuccess: () => invalidateAccounts(queryClient),
	});
}

/**
 * Deletes a business account and clears its cached member data.
 *
 * @param accountId Account to delete.
 * @returns The mutation controls and status.
 */
export function useDeleteBusinessAccount(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => deleteBusinessAccountFn({ data: { accountId } }),
		onSuccess: () => {
			queryClient.removeQueries({ queryKey: memberKeys.list(accountId) });
			return invalidateAccounts(queryClient);
		},
	});
}

/**
 * Sets an account's opening cash balance and refreshes everything that adds
 * it in: the account list, the dashboard totals and the reports.
 *
 * @param accountId Account whose balance is being set.
 * @returns The mutation controls and status.
 */
export function useSetOpeningCashBalance(accountId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (amount: number) =>
			setOpeningCashBalanceFn({ data: { accountId, amount } }),
		onSuccess: async () => {
			await Promise.all([
				invalidateAccounts(queryClient),
				queryClient.invalidateQueries({
					queryKey: dashboardKeys.all(accountId),
				}),
				queryClient.invalidateQueries({ queryKey: reportKeys.all(accountId) }),
			]);
		},
	});
}

export type AccountMember = AccountMemberRow;
