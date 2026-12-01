import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "#/components/common/error-alert";
import { SubscriptionFormSheet } from "#/components/subscriptions/subscription-form-sheet";
import { SubscriptionsList } from "#/components/subscriptions/subscriptions-list";
import { Card, CardContent } from "#/components/ui/card";
import type { ExpenseRow } from "#/database/expenses/queries.expenses";
import { useActiveAccount } from "#/hooks/accounts/use-active-account";
import {
	subscriptionName,
	useCancelSubscription,
	useRemoveSubscription,
	useSubscriptions,
} from "#/hooks/subscriptions/use-subscriptions";
import { authClient } from "#/lib/auth/client";

/** Route configuration for subscription renewals and cancellation management. */
export const Route = createFileRoute("/subscriptions/")({
	component: SubscriptionsPage,
});

/** Manages recurring subscriptions for the currently selected account. */
function SubscriptionsPage() {
	const navigate = useNavigate();
	const { data: session, isFetching } = useSession(authClient);
	const signedOut = !session && !isFetching;
	useEffect(() => {
		if (signedOut) {
			void navigate({ to: "/auth/$path", params: { path: "sign-in" } });
		}
	}, [signedOut, navigate]);

	const { accounts, account } = useActiveAccount();
	const [editing, setEditing] = useState<ExpenseRow>();
	const subscriptions = useSubscriptions(account?.id);
	const cancelSubscription = useCancelSubscription(account?.id ?? "");
	const removeSubscription = useRemoveSubscription(account?.id ?? "");

	if (!session) return null;

	/** Ends a subscription today while keeping its past charges. */
	function cancel(item: ExpenseRow) {
		if (
			!window.confirm(
				`Cancel "${subscriptionName(item)}"? Past charges will be kept.`,
			)
		)
			return;
		cancelSubscription.mutate(item.id, {
			onSuccess: () => toast.success("Subscription cancelled"),
			onError: (error) =>
				toast.error("Couldn't cancel subscription", {
					description: error.message,
				}),
		});
	}

	/** Permanently removes a subscription and all its charges after confirmation. */
	function remove(item: ExpenseRow) {
		if (
			!window.confirm(
				`Permanently delete "${subscriptionName(item)}" and all of its past charges?`,
			)
		)
			return;
		removeSubscription.mutate(item.id, {
			onSuccess: () => toast.success("Subscription record deleted"),
			onError: (error) =>
				toast.error("Couldn't delete subscription", {
					description: error.message,
				}),
		});
	}

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
			<div>
				<h1 className="text-3xl font-bold">Subscriptions</h1>
				<p className="text-sm text-muted-foreground">
					Repeating expenses in the Subscriptions category. Every charge counts
					toward your spending.
				</p>
			</div>

			{accounts.isError ? (
				<ErrorAlert
					title="Couldn't load your accounts"
					error={accounts.error}
				/>
			) : account ? (
				subscriptions.isError ? (
					<ErrorAlert
						title="Couldn't load subscriptions"
						error={subscriptions.error}
					/>
				) : subscriptions.isPending ? (
					<Card>
						<CardContent className="py-12 text-center text-muted-foreground">
							Loading subscriptions...
						</CardContent>
					</Card>
				) : (
					<SubscriptionsList
						subscriptions={subscriptions.data}
						currency={account.base_currency}
						onEdit={setEditing}
						onCancel={cancel}
						onDelete={remove}
					/>
				)
			) : null}

			{account && (
				<SubscriptionFormSheet
					account={account}
					open={editing !== undefined}
					subscription={editing}
					onClose={() => setEditing(undefined)}
				/>
			)}
		</div>
	);
}
