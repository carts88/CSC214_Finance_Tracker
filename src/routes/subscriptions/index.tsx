import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AccountPicker } from "#/components/accounts/account-picker";
import { ErrorAlert } from "#/components/common/error-alert";
import { HeaderActions } from "#/components/navigation/header-actions";
import { SubscriptionFormSheet } from "#/components/subscriptions/subscription-form-sheet";
import { SubscriptionsList } from "#/components/subscriptions/subscriptions-list";
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import { canWrite } from "#/database/accounts/roles";
import type { SubscriptionRow } from "#/database/subscriptions/queries.subscriptions";
import { useMyAccounts } from "#/hooks/accounts/use-my-accounts";
import {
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

	const accounts = useMyAccounts();
	const [selectedId, setSelectedId] = useState<string>();
	const [adding, setAdding] = useState(false);
	const [editing, setEditing] = useState<SubscriptionRow>();
	const account =
		accounts.data?.find((item) => item.id === selectedId) ?? accounts.data?.[0];
	const subscriptions = useSubscriptions(account?.id);
	const cancelSubscription = useCancelSubscription(account?.id ?? "");
	const removeSubscription = useRemoveSubscription(account?.id ?? "");

	if (!session) return null;

	/** Marks a subscription as cancelled while retaining its history. */
	function cancel(item: SubscriptionRow) {
		if (!window.confirm(`Cancel "${item.name}"? Its record will be kept.`))
			return;
		cancelSubscription.mutate(item.id, {
			onSuccess: () => toast.success("Subscription cancelled"),
			onError: (error) =>
				toast.error("Couldn't cancel subscription", {
					description: error.message,
				}),
		});
	}

	/** Permanently removes a subscription record after user confirmation. */
	function remove(item: SubscriptionRow) {
		if (!window.confirm(`Permanently delete "${item.name}"?`)) return;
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
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="text-3xl font-bold">Subscriptions</h1>
				{accounts.data && accounts.data.length > 1 && account && (
					<AccountPicker
						accounts={accounts.data}
						value={account.id}
						onChange={setSelectedId}
					/>
				)}
			</div>

			{account && canWrite(account.role) && (
				<HeaderActions>
					<Button
						variant="outline"
						size="sm"
						onClick={() => setAdding(true)}
						disabled={
							(subscriptions.data?.filter((item) => item.status === "active")
								.length ?? 0) >= 5
						}
					>
						<Plus />
						Add subscription
					</Button>
					<p className="text-sm text-muted-foreground">
						Up to 5 active subscriptions per account.
					</p>
				</HeaderActions>
			)}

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
				<>
					<SubscriptionFormSheet
						account={account}
						open={adding}
						onClose={() => setAdding(false)}
					/>
					<SubscriptionFormSheet
						account={account}
						open={editing !== undefined}
						subscription={editing}
						onClose={() => setEditing(undefined)}
					/>
				</>
			)}
		</div>
	);
}
