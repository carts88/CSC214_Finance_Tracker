// Created by Noah

import { useSession } from "@better-auth-ui/react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AccountPicker } from "#/components/accounts/account-picker";
import { ErrorAlert } from "#/components/common/error-alert";
import { ContributionSheet } from "#/components/goals/contribution-sheet";
import { GoalFormSheet } from "#/components/goals/goal-form-sheet.tsx";
import { GoalsList } from "#/components/goals/goals-list.tsx";
import { HeaderActions } from "#/components/navigation/header-actions";
import { Button } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { canWrite } from "#/database/accounts/roles";
import type { GoalRow } from "#/database/goals/queries.goals";
import { useMyAccounts } from "#/hooks/accounts/use-my-accounts";
import { useGoals, useRemoveGoal, useSaveGoal } from "#/hooks/goals/use-goals";
import { authClient } from "#/lib/auth/client";

/** Route configuration for savings-goal tracking and contributions. */
export const Route = createFileRoute("/goals-management/")({
	component: GoalsPage,
});

/** Displays goals for the selected account and coordinates goal actions. */
function GoalsPage() {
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
	const [editing, setEditing] = useState<GoalRow>();
	const [contributing, setContributing] = useState<GoalRow>();

	const account =
		accounts.data?.find((a) => a.id === selectedId) ?? accounts.data?.[0];
	const goals = useGoals(account?.id);
	const removeGoal = useRemoveGoal(account?.id ?? "");
	const saveGoal = useSaveGoal(account?.id ?? "");

	if (!session) return null;

	/** Deletes a goal and offers an undo action that restores its saved values. */
	function handleDelete(goal: GoalRow) {
		removeGoal.mutate(goal.id, {
			onSuccess: () =>
				toast.success("Goal deleted", {
					action: {
						label: "Undo",
						onClick: () =>
							saveGoal.mutate(
								{
									name: goal.name,
									currentAmount: goal.current_amount,
									targetAmount: goal.target_amount,
									deadline: goal.deadline,
									monthlyContribution: goal.monthly_contribution ?? 0,
									incomePercentage: goal.income_percentage ?? 0,
									goalId: goal.id,
								},
								{
									onError: () => toast.error("Couldn't restore the goal"),
								},
							),
					},
				}),
			onError: (error) =>
				toast.error("Couldn't delete the goal", {
					description: error.message,
				}),
		});
	}

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="text-3xl font-bold">Financial Goals</h1>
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
					<Button variant="outline" size="sm" onClick={() => setAdding(true)}>
						<Plus />
						Add goal
					</Button>
				</HeaderActions>
			)}

			{accounts.isError ? (
				<ErrorAlert
					title="Couldn't load your accounts"
					error={accounts.error}
				/>
			) : account ? (
				<div key={account.id} className="flex flex-col gap-6">
					{goals.isPending ? (
						<Card>
							<CardContent className="py-12 text-center text-muted-foreground">
								Loading goals...
							</CardContent>
						</Card>
					) : goals.isError ? (
						<ErrorAlert title="Couldn't load goals" error={goals.error} />
					) : (
						<GoalsList
							account={account}
							goals={goals.data}
							onEdit={setEditing}
							onAddContribution={setContributing}
							onDelete={(goalId) => {
								const goal = goals.data.find((item) => item.id === goalId);
								if (goal) handleDelete(goal);
							}}
						/>
					)}

					<GoalFormSheet
						account={account}
						open={adding}
						onClose={() => setAdding(false)}
					/>
					<GoalFormSheet
						account={account}
						open={editing !== undefined}
						goal={editing}
						onClose={() => setEditing(undefined)}
					/>
					<ContributionSheet
						accountId={account.id}
						currency={account.base_currency}
						goal={contributing}
						onClose={() => setContributing(undefined)}
					/>
				</div>
			) : (
				<Card>
					<CardContent className="flex gap-4 py-12">
						<Skeleton className="h-44 flex-1 rounded-xl" />
						<Skeleton className="hidden h-44 flex-1 rounded-xl md:block" />
					</CardContent>
				</Card>
			)}
		</div>
	);
}
