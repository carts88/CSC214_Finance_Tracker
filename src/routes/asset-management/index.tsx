import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AssetsCard } from "#/components/asset-management/assets-card/assets-card";
import { AssetsCardSkeleton } from "#/components/asset-management/assets-card/assets-card-skeleton";
import { DeleteSelectedAssetsButton } from "#/components/asset-management/delete-selected-assets-button";
import { ErrorAlert } from "#/components/common/error-alert";
import { HeaderActions } from "#/components/navigation/header-actions";
import { canWrite } from "#/database/accounts/roles";
import { useActiveAccount } from "#/hooks/accounts/use-active-account";
import { useTransactionSelection } from "#/hooks/use-transaction-selection";
import { authClient } from "#/lib/auth/client";

/** Route configuration for listing and managing account assets. */
export const Route = createFileRoute("/asset-management/")({
	component: AssetManagementPage,
});

/** Lists account assets and coordinates adding or deleting selected assets. */
function AssetManagementPage() {
	const navigate = useNavigate();
	const { data: session, isFetching } = useSession(authClient);
	const signedOut = !session && !isFetching;

	useEffect(() => {
		if (signedOut) {
			void navigate({ to: "/auth/$path", params: { path: "sign-in" } });
		}
	}, [signedOut, navigate]);

	const { accounts, account } = useActiveAccount();
	/** Rows checked in the table; deleted together from the toolbar. */
	const selection = useTransactionSelection(account?.id);

	if (!session) return null;

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
			<h1 className="text-3xl font-bold">Asset Management</h1>

			{account && canWrite(account.role) && (
				<HeaderActions>
					<DeleteSelectedAssetsButton
						account={account}
						selected={selection.assets}
						onDeleted={selection.clear}
					/>
				</HeaderActions>
			)}

			{accounts.isError ? (
				<ErrorAlert
					title="Couldn't load your accounts"
					error={accounts.error}
				/>
			) : account ? (
				// Remount per account so the open sheets and forms reset on switch.
				<div key={account.id} className="flex flex-col gap-6">
					<AssetsCard
						account={account}
						selected={selection.assets}
						onSelectedChange={selection.setAssets}
					/>
				</div>
			) : (
				<AssetsCardSkeleton />
			)}
		</div>
	);
}
