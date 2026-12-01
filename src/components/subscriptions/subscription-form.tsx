import { format } from "date-fns";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldGroup } from "#/components/ui/field";
import type { ExpenseRow } from "#/database/expenses/queries.expenses";
import {
	type SubscriptionValues,
	subscriptionValuesSchema,
} from "#/database/expenses/schemas.expenses";
import { FREQUENCIES } from "#/database/schemas.recurrence";
import {
	subscriptionName,
	useSaveSubscription,
} from "#/hooks/subscriptions/use-subscriptions";

interface SubscriptionFormProps {
	accountId: string;
	currency: string;
	/** The subscription (a repeating expense) to edit, if any. */
	subscription?: ExpenseRow;
	onSaved: () => void;
}

const frequencyOptions = FREQUENCIES.filter(
	(frequency) => frequency.value !== "never",
);

/**
 * Creates or updates a subscription. It's saved as a repeating expense in
 * the Subscriptions category, so every charge counts toward spending.
 */
export function SubscriptionForm({
	accountId,
	currency,
	subscription,
	onSaved,
}: SubscriptionFormProps) {
	const saveSubscription = useSaveSubscription(accountId);
	const defaultValues: SubscriptionValues = {
		name: subscription ? subscriptionName(subscription) : "",
		amount: subscription?.amount ?? 0,
		frequency:
			subscription && subscription.frequency !== "never"
				? subscription.frequency
				: "monthly",
		occurredOn: subscription?.occurred_on ?? format(new Date(), "yyyy-MM-dd"),
		endDate: subscription?.end_date ?? "",
	};

	const form = useAppForm({
		defaultValues,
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
								description={
									subscription
										? "Changes apply to every charge in this subscription."
										: undefined
								}
								options={frequencyOptions}
							/>
						)}
					</form.AppField>
					<form.AppField name="occurredOn">
						{(field) => <field.DateField label="First charge date" />}
					</form.AppField>
					<form.AppField name="endDate">
						{(field) => (
							<field.DateField
								label="Ends on"
								description="Optional. Leave empty to renew until you cancel it."
								placeholder="No end date"
							/>
						)}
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
