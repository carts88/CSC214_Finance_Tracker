import { format } from "date-fns";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldGroup } from "#/components/ui/field";
import { FREQUENCIES } from "#/database/schemas.recurrence";
import type { SubscriptionRow } from "#/database/subscriptions/queries.subscriptions";
import {
	type SubscriptionValues,
	subscriptionValuesSchema,
} from "#/database/subscriptions/schemas.subscriptions";
import { useSaveSubscription } from "#/hooks/subscriptions/use-subscriptions";

interface SubscriptionFormProps {
	accountId: string;
	currency: string;
	subscription?: SubscriptionRow;
	onSaved: () => void;
}

const frequencyOptions = FREQUENCIES.filter(
	(frequency) => frequency.value !== "never",
);

/** Creates or updates a separately tracked subscription. */
export function SubscriptionForm({
	accountId,
	currency,
	subscription,
	onSaved,
}: SubscriptionFormProps) {
	const saveSubscription = useSaveSubscription(accountId);
	const form = useAppForm({
		defaultValues: {
			name: subscription?.name ?? "",
			amount: subscription?.amount ?? 0,
			frequency: subscription?.frequency ?? "monthly",
			nextRenewal:
				subscription?.next_renewal ?? format(new Date(), "yyyy-MM-dd"),
		} satisfies SubscriptionValues,
		validators: { onSubmit: subscriptionValuesSchema },
		onSubmit: async ({ value, formApi }) => {
			await saveSubscription.mutateAsync({
				...value,
				subscriptionId: subscription?.id,
			});
			if (!subscription) formApi.reset();
			onSaved();
		},
	});

	return (
		<form.AppForm>
			<form.Form>
				<FieldGroup>
					<form.AppField name="name">
						{(field) => <field.TextField label="Subscription name" />}
					</form.AppField>
					<form.AppField name="amount">
						{(field) => (
							<field.CurrencyField currency={currency} label="Charge amount" />
						)}
					</form.AppField>
					<form.AppField name="frequency">
						{(field) => (
							<field.SelectField
								label="Renewal frequency"
								options={frequencyOptions}
							/>
						)}
					</form.AppField>
					<form.AppField name="nextRenewal">
						{(field) => <field.DateField label="Next renewal date" />}
					</form.AppField>
					<form.FormError />
					<div className="flex justify-end gap-2">
						<form.ResetButton />
						<form.SubmitButton>
							{subscription ? "Save changes" : "Add subscription"}
						</form.SubmitButton>
					</div>
				</FieldGroup>
			</form.Form>
		</form.AppForm>
	);
}
