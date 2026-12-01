import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "#/components/common/error-alert";
import { LoanFormSheet } from "#/components/loans/loan-form-sheet";
import { LoansList } from "#/components/loans/loans-list";
import { Card, CardContent } from "#/components/ui/card";
import type { LoanRow } from "#/database/loans/queries.loans";
import { useActiveAccount } from "#/hooks/accounts/use-active-account";
import { useLoans, useRemoveLoan } from "#/hooks/loans/use-loans";
import { authClient } from "#/lib/auth/client";

/** Route configuration for loan balances and debt tracking. */
export const Route = createFileRoute("/loans/")({ component: LoansPage });

/** Lists and manages loan balances for the selected finance account. */
function LoansPage() {
	const navigate = useNavigate();
	const { data: session, isFetching } = useSession(authClient);
	const signedOut = !session && !isFetching;

	useEffect(() => {
		if (signedOut) {
			void navigate({ to: "/auth/$path", params: { path: "sign-in" } });
		}
	}, [signedOut, navigate]);

	const { accounts, account } = useActiveAccount();
	const [editing, setEditing] = useState<LoanRow>();
	const loans = useLoans(account?.id);
	const removeLoan = useRemoveLoan(account?.id ?? "");

	if (!session) return null;

	/** Confirms and removes a loan, reporting the result to the user. */
	function handleDelete(loan: LoanRow) {
		if (
			!account ||
			!window.confirm(`Delete "${loan.name}" and its loan record?`)
		) {
			return;
		}
		removeLoan.mutate(loan.id, {
			onSuccess: () => toast.success("Loan deleted"),
			onError: (error) =>
				toast.error("Couldn't delete loan", { description: error.message }),
		});
	}

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
			<div>
				<h1 className="text-3xl font-bold">Loans &amp; Debt</h1>
				<p className="text-sm text-muted-foreground">
					Up to 3 active loans per account.
				</p>
			</div>

			{accounts.isError ? (
				<ErrorAlert
					title="Couldn't load your accounts"
					error={accounts.error}
				/>
			) : account ? (
				loans.isError ? (
					<ErrorAlert title="Couldn't load loans" error={loans.error} />
				) : loans.isPending ? (
					<Card>
						<CardContent className="py-12 text-center text-muted-foreground">
							Loading loans...
						</CardContent>
					</Card>
				) : (
					<LoansList
						loans={loans.data}
						currency={account.base_currency}
						onEdit={setEditing}
						onDelete={handleDelete}
					/>
				)
			) : null}

			{account && (
				<LoanFormSheet
					account={account}
					open={editing !== undefined}
					loan={editing}
					onClose={() => setEditing(undefined)}
				/>
			)}
		</div>
	);
}
