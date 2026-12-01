import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AccountBackupCard } from "#/components/accounts/account-backup-card";
import { AccountPicker } from "#/components/accounts/account-picker";
import { BusinessAccountDetails } from "#/components/accounts/business-account-details";
import { CreateBusinessAccountForm } from "#/components/accounts/create-business-account-form";
import { OpeningCashCard } from "#/components/accounts/opening-cash-card";
import { ErrorAlert } from "#/components/common/error-alert";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { useActiveAccount } from "#/hooks/accounts/use-active-account";
import { authClient } from "#/lib/auth/client";

/** Route configuration for business accounts, backups, and account settings. */
export const Route = createFileRoute("/accounts/")({
	component: AccountsPage,
});

/** Manages business-account details, opening cash, and account backups. */
function AccountsPage() {
	const navigate = useNavigate();
	const { data: session, isFetching } = useSession(authClient);
	const signedOut = !session && !isFetching;
	useEffect(() => {
		if (signedOut) {
			void navigate({ to: "/auth/$path", params: { path: "sign-in" } });
		}
	}, [signedOut, navigate]);

	const { accounts, account: active } = useActiveAccount();
	const [selectedId, setSelectedId] = useState<string>();
	const businesses =
		accounts.data?.filter((item) => item.type === "business") ?? [];
	// Starts on the business chosen in the sidebar, if one is.
	const business =
		businesses.find((item) => item.id === selectedId) ??
		businesses.find((item) => item.id === active?.id) ??
		businesses[0];

	if (!session) return null;

	return (
		<div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 md:p-8">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="text-3xl font-bold">Account Management</h1>
				{businesses.length > 1 && business && (
					<AccountPicker
						accounts={businesses}
						value={business.id}
						onChange={setSelectedId}
					/>
				)}
			</div>

			{accounts.isError ? (
				<ErrorAlert
					title="Couldn't load your accounts"
					error={accounts.error}
				/>
			) : (
				<>
					<Card>
						<CardHeader>
							<CardTitle>Personal account</CardTitle>
						</CardHeader>
						<CardContent className="text-sm text-muted-foreground">
							Your personal account is private and kept separate from business
							accounts.
						</CardContent>
					</Card>

					<CreateBusinessAccountForm />

					<AccountBackupCard />

					{/* The account chosen in the sidebar, like every other page. */}
					{active && <OpeningCashCard key={active.id} account={active} />}

					{business && (
						<BusinessAccountDetails
							key={business.id}
							account={business}
							onDeleted={() => setSelectedId(undefined)}
						/>
					)}
				</>
			)}
		</div>
	);
}
