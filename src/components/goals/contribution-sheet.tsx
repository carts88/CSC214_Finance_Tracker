import { toast } from "sonner";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldGroup } from "#/components/ui/field";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import type { GoalRow } from "#/database/goals/queries.goals";
import { manualContributionSchema } from "#/database/goals/schemas.goals";
import { useAddContribution } from "#/hooks/goals/use-goals";
import { useMoney } from "#/hooks/use-money";

interface ContributionSheetProps {
	accountId: string;
	currency: string;
	goal: GoalRow | undefined;
	onClose: () => void;
}

/** Provides an explicit form for adding money to an existing savings goal. */
export function ContributionSheet({
	accountId,
	currency,
	goal,
	onClose,
}: ContributionSheetProps) {
	const addContribution = useAddContribution(accountId);
	const money = useMoney(currency);
	const remaining = goal ? goal.target_amount - goal.current_amount : 0;
	const form = useAppForm({
		defaultValues: { amount: 0 },
		validators: { onSubmit: manualContributionSchema },
		onSubmit: async ({ value, formApi }) => {
			if (!goal) return;
			await addContribution.mutateAsync({
				goalId: goal.id,
				amount: value.amount,
			});
			toast.success("Contribution added");
			formApi.reset();
			onClose();
		},
	});

	return (
		<Sheet
			open={goal !== undefined}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<SheetContent className="overflow-y-auto">
				<SheetHeader>
					<SheetTitle>Add to savings goal</SheetTitle>
					<SheetDescription>
						{goal
							? `${goal.name} has ${money.format(remaining)} remaining.`
							: "Record money added to this goal."}
					</SheetDescription>
				</SheetHeader>
				<div className="px-4 pb-4">
					<form.AppForm>
						<form.Form>
							<FieldGroup>
								<form.AppField name="amount">
									{(field) => (
										<field.CurrencyField
											currency={currency}
											label="Contribution amount"
										/>
									)}
								</form.AppField>
								<form.FormError />
								<div className="flex justify-end gap-2">
									<form.ResetButton />
									<form.SubmitButton>Add contribution</form.SubmitButton>
								</div>
							</FieldGroup>
						</form.Form>
					</form.AppForm>
				</div>
			</SheetContent>
		</Sheet>
	);
}
