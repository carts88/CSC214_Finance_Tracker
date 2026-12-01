import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { DeleteSelectedButton } from "#/components/common/delete-selected-button";
import { ErrorAlert } from "#/components/common/error-alert";
import { ExpensesCard } from "#/components/expense-management/expenses-card/expenses-card";
import { ExpensesCardSkeleton } from "#/components/expense-management/expenses-card/expenses-card-skeleton";
import { IncomesCard } from "#/components/income-management/incomes-card/incomes-card";
import { IncomesCardSkeleton } from "#/components/income-management/incomes-card/incomes-card-skeleton";
import { HeaderActions } from "#/components/navigation/header-actions";
import { canWrite } from "#/database/accounts/roles";
import { useActiveAccount } from "#/hooks/accounts/use-active-account";
import { useTransactionSelection } from "#/hooks/use-transaction-selection";
import { authClient } from "#/lib/auth/client";

/** Route configuration for managing recurring and one-time income and expenses. */
export const Route = createFileRoute("/finance-management/")({
	component: ExpenseManagementPage,
});

/** Manages account income and expenses, including recurring entries. */
function ExpenseManagementPage() {
	const navigate = useNavigate();
	const { data: session, isFetching } = useSession(authClient);
	const signedOut = !session && !isFetching;

	useEffect(() => {
		if (signedOut) {
			void navigate({ to: "/auth/$path", params: { path: "sign-in" } });
		}
	}, [signedOut, navigate]);

	const { accounts, account } = useActiveAccount();
	/** Rows checked in each table; deleted together from the toolbar. */
	const selection = useTransactionSelection(account?.id);

	if (!session) return null;

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
			<h1 className="text-3xl font-bold">Finance Management</h1>

			{account && canWrite(account.role) && (
				<HeaderActions>
					<DeleteSelectedButton
						account={account}
						selectedIncomes={selection.incomes}
						selectedExpenses={selection.expenses}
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
					<IncomesCard
						account={account}
						selected={selection.incomes}
						onSelectedChange={selection.setIncomes}
					/>
					<ExpensesCard
						account={account}
						selected={selection.expenses}
						onSelectedChange={selection.setExpenses}
					/>
				</div>
			) : (
				<>
					<IncomesCardSkeleton />
					<ExpensesCardSkeleton />
				</>
			)}
		</div>
	);
}
