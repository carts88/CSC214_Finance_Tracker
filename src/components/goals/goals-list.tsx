// Created by Noah

import { CircleDollarSign, Pencil, Target, Trash2 } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Progress } from "#/components/ui/progress";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import { canWrite } from "#/database/accounts/roles";
import type { GoalRow } from "#/database/goals/queries.goals";
import { useMoney } from "#/hooks/use-money";

interface IGoalsList {
	account: UserAccountRow;
	goals?: GoalRow[];
	onEdit?: (goal: GoalRow) => void;
	onDelete?: (id: string) => void;
	onAddContribution?: (goal: GoalRow) => void;
}

/**
 * Displays an account's savings goals with progress and optional edit/delete actions.
 *
 * @param account the finance account whose goals are displayed
 * @param goals the goals to display
 * @param onEdit callback invoked when a goal's edit action is selected
 * @param onDelete callback invoked when a goal's delete action is selected
 * @returns A grid of goal cards, or an empty-state card when there are no goals.
 */
export function GoalsList({
	account,
	goals = [],
	onEdit,
	onDelete,
	onAddContribution,
}: IGoalsList) {
	const money = useMoney(account.base_currency);

	if (goals.length === 0) {
		return (
			<Card>
				<CardContent className="flex flex-col items-center justify-center py-12 text-center">
					<Target className="mb-3 h-10 w-10 text-muted-foreground" />
					<p className="text-lg font-medium">No goals set yet</p>
					<p className="text-sm text-muted-foreground">
						Click &ldquo;Add goal&rdquo; above to start tracking a savings
						target.
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
			{goals.map((goal) => {
				const percentage =
					goal.target_amount > 0
						? Math.min(
								100,
								Math.round((goal.current_amount / goal.target_amount) * 100),
							)
						: 0;

				return (
					<Card key={goal.id}>
						<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
							<CardTitle className="text-base font-semibold">
								{goal.name}
							</CardTitle>
							{canWrite(account.role) && (
								<div className="flex items-center gap-1">
									{onAddContribution &&
										goal.current_amount < goal.target_amount && (
											<Button
												variant="ghost"
												size="icon"
												onClick={() => onAddContribution(goal)}
												aria-label={`Add contribution to ${goal.name}`}
											>
												<CircleDollarSign className="h-4 w-4 text-muted-foreground" />
											</Button>
										)}
									{onEdit && (
										<Button
											variant="ghost"
											size="icon"
											onClick={() => onEdit(goal)}
											aria-label={`Edit ${goal.name}`}
										>
											<Pencil className="h-4 w-4 text-muted-foreground" />
										</Button>
									)}
									{onDelete && (
										<Button
											variant="ghost"
											size="icon"
											onClick={() => onDelete(goal.id)}
											aria-label={`Delete ${goal.name}`}
										>
											<Trash2 className="h-4 w-4 text-destructive" />
										</Button>
									)}
								</div>
							)}
						</CardHeader>
						<CardContent className="space-y-3">
							<div className="flex justify-between text-sm">
								<span className="font-medium">
									{money.format(goal.current_amount)}
								</span>
								<span className="text-muted-foreground">
									of {money.format(goal.target_amount)} ({percentage}%)
								</span>
							</div>
							<Progress value={percentage} />
							<p className="text-xs text-muted-foreground">
								{goal.monthly_contribution
									? `Automatically adds ${money.format(goal.monthly_contribution)} each month when the app is opened.`
									: goal.income_percentage
										? `Automatically adds ${goal.income_percentage}% of recurring monthly income when the app is opened.`
										: "Manual contributions"}
							</p>
							{goal.deadline && (
								<p className="text-xs text-muted-foreground">
									Target date: {new Date(goal.deadline).toLocaleDateString()}
								</p>
							)}
						</CardContent>
					</Card>
				);
			})}
		</div>
	);
}
