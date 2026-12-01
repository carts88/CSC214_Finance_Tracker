import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { AccountPicker } from "#/components/accounts/account-picker";
import { AssetFormSheet } from "#/components/asset-management/assets-card/asset-form-sheet";
import { AssetsCard } from "#/components/asset-management/assets-card/assets-card";
import { AssetsCardSkeleton } from "#/components/asset-management/assets-card/assets-card-skeleton";
import { DeleteSelectedAssetsButton } from "#/components/asset-management/delete-selected-assets-button";
import { ErrorAlert } from "#/components/common/error-alert";
import { HeaderActions } from "#/components/navigation/header-actions";
import { Button } from "#/components/ui/button";
import { canWrite } from "#/database/accounts/roles";
import { useMyAccounts } from "#/hooks/accounts/use-my-accounts";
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

	const accounts = useMyAccounts();
	const [selectedId, setSelectedId] = useState<string>();
	const [adding, setAdding] = useState(false);
	/** Rows checked in the table; deleted together from the toolbar. */
	const [selected, setSelected] = useState<Set<string>>(() => new Set());

	/** Clears selected asset rows so a selection cannot carry across accounts. */
	function switchAccount(id: string) {
		setSelectedId(id);
		setSelected(new Set());
	}
	const account =
		accounts.data?.find((a) => a.id === selectedId) ?? accounts.data?.[0];

	if (!session) return null;

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="text-3xl font-bold">Asset Management</h1>
				{accounts.data && accounts.data.length > 1 && account && (
					<AccountPicker
						accounts={accounts.data}
						value={account.id}
						onChange={switchAccount}
					/>
				)}
			</div>

			{account && canWrite(account.role) && (
				<HeaderActions>
					<DeleteSelectedAssetsButton
						account={account}
						selected={selected}
						onDeleted={() => setSelected(new Set())}
					/>
					<Button variant="outline" size="sm" onClick={() => setAdding(true)}>
						<Plus />
						Add asset
					</Button>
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
						selected={selected}
						onSelectedChange={setSelected}
					/>

					{/* "Add" sheet opened from the toolbar (renders as an overlay). */}
					<AssetFormSheet
						account={account}
						open={adding}
						onClose={() => setAdding(false)}
					/>
				</div>
			) : (
				<AssetsCardSkeleton />
			)}
		</div>
	);
}
