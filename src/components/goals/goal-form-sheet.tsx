// Created by Noah

import { toast } from "sonner";
import { AddGoalForm } from "#/components/goals/add-goal-form/add-goal-form.tsx";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import type { GoalRow } from "#/database/goals/queries.goals";

interface IGoalFormSheet {
	account: UserAccountRow;
	open: boolean;
	/** The goal being edited; omit to add a new one. */
	goal?: GoalRow;
	onClose: () => void;
}

/**
 * Opens the savings-goal form for adding or editing a goal.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Account, open state, optional goal, and close callback.
 * @returns The savings-goal editor sheet.
 */
export function GoalFormSheet({
	account,
	open,
	goal,
	onClose,
}: IGoalFormSheet) {
	return (
		<Sheet
			open={open}
			onOpenChange={(next) => {
				if (!next) onClose();
			}}
		>
			<SheetContent className="overflow-y-auto">
				<SheetHeader>
					<SheetTitle>{goal ? "Edit goal" : "Add goal"}</SheetTitle>
					<SheetDescription>
						{goal
							? "Update the details of this goal."
							: `Set a new savings target for ${account.name}.`}
					</SheetDescription>
				</SheetHeader>
				<div className="px-4 pb-4">
					<AddGoalForm
						// New key per goal so the form's defaults reload.
						key={goal?.id ?? "new"}
						accountId={account.id}
						currency={account.base_currency}
						goal={goal}
						onSaved={() => {
							toast.success(goal ? "Goal updated" : "Goal added");
							onClose();
						}}
					/>
				</div>
			</SheetContent>
		</Sheet>
	);
}
