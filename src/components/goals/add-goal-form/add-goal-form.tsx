// Created by Noah

import { useAppForm } from "#/components/form/use-app-form";
import { FieldGroup } from "#/components/ui/field";
import type { GoalRow } from "#/database/goals/queries.goals";
import {
	type GoalValues,
	goalValuesSchema,
} from "#/database/goals/schemas.goals";
import { useSaveGoal } from "#/hooks/goals/use-goals";

interface IAddGoalForm {
	accountId: string;
	currency: string;
	goal?: GoalRow;
	onSaved: () => void;
}

/**
 * Renders a form for creating a savings goal or editing an existing one.
 *
 * @param accountId the finance account that owns the goal
 * @param currency the currency used to display amount fields
 * @param goal the goal to edit, or undefined when creating a goal
 * @param onSaved callback invoked after the goal is saved
 * @returns The savings-goal form.
 */
export function AddGoalForm({
	accountId,
	currency,
	goal,
	onSaved,
}: IAddGoalForm) {
	const isEditing = Boolean(goal);
	const saveGoal = useSaveGoal(accountId);
	const defaultValues: GoalValues = {
		name: goal?.name ?? "",
		currentAmount: goal?.current_amount ?? 0,
		targetAmount: goal?.target_amount ?? 0,
		deadline: goal?.deadline ?? null,
		monthlyContribution: goal?.monthly_contribution ?? 0,
		incomePercentage: goal?.income_percentage ?? 0,
	};

	const form = useAppForm({
		defaultValues,
		validators: { onSubmit: goalValuesSchema },
		onSubmit: async ({ value, formApi }) => {
			await saveGoal.mutateAsync({
				...value,
				goalId: goal?.id,
			});
			if (!isEditing) formApi.reset();
			onSaved();
		},
	});

	return (
		<form.AppForm>
			<form.Form>
				<FieldGroup>
					<form.AppField name="name">
						{(field) => (
							<field.TextField
								label="Goal name"
								placeholder="e.g., Emergency Fund"
							/>
						)}
					</form.AppField>
					<form.AppField name="currentAmount">
						{(field) => (
							<field.CurrencyField currency={currency} label="Current saved" />
						)}
					</form.AppField>
					<form.AppField name="targetAmount">
						{(field) => (
							<field.CurrencyField currency={currency} label="Target amount" />
						)}
					</form.AppField>
					<form.AppField name="monthlyContribution">
						{(field) => (
							<field.CurrencyField
								currency={currency}
								label="Automatic monthly contribution"
								description="Leave at $0 to use a percentage or add funds manually."
							/>
						)}
					</form.AppField>
					<form.AppField name="incomePercentage">
						{(field) => (
							<field.NumberField
								label="Or percentage of recurring monthly income"
								description="Enter 0 to use a fixed amount or manual contributions."
								min={0}
								max={100}
								step={0.1}
							/>
						)}
					</form.AppField>
					<form.AppField name="deadline">
						{(field) => (
							<field.DateField label="Target date" description="Optional." />
						)}
					</form.AppField>
					<form.FormError />
					<div className="flex justify-end gap-2">
						<form.ResetButton />
						<form.SubmitButton>
							{isEditing ? "Save changes" : "Create goal"}
						</form.SubmitButton>
					</div>
				</FieldGroup>
			</form.Form>
		</form.AppForm>
	);
}
