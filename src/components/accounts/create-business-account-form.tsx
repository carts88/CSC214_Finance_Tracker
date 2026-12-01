import { z } from "zod";
import { useAppForm } from "#/components/form/use-app-form";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { useCreateBusinessAccount } from "#/hooks/accounts/use-account-management";
import { CURRENCY_LABELS, SUPPORTED_CURRENCIES } from "#/lib/currency";

const businessAccountSchema = z.object({
	name: z.string().trim().min(1, "Enter an account name").max(100),
	baseCurrency: z.enum(SUPPORTED_CURRENCIES),
	legalName: z.string().trim().max(150),
	taxId: z.string().trim().max(80),
});

/** Provides a form to create a business finance account. */
export function CreateBusinessAccountForm() {
	const createAccount = useCreateBusinessAccount();
	const form = useAppForm({
		defaultValues: {
			name: "",
			baseCurrency: "USD",
			legalName: "",
			taxId: "",
		},
		validators: { onSubmit: businessAccountSchema },
		onSubmit: async ({ value, formApi }) => {
			await createAccount.mutateAsync({
				name: value.name,
				baseCurrency: value.baseCurrency,
				legalName: value.legalName || undefined,
				taxId: value.taxId || undefined,
			});
			formApi.reset();
		},
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>Create a business account</CardTitle>
			</CardHeader>
			<CardContent>
				<form.AppForm>
					<form.Form>
						<FieldGroup>
							<form.AppField name="name">
								{(field) => (
									<field.TextField
										label="Account name"
										placeholder="My business"
									/>
								)}
							</form.AppField>
							<form.AppField name="baseCurrency">
								{(field) => (
									<field.SelectField
										label="Base currency"
										options={SUPPORTED_CURRENCIES.map((code) => ({
											value: code,
											label: `${code} — ${CURRENCY_LABELS[code]}`,
										}))}
									/>
								)}
							</form.AppField>
							<form.AppField name="legalName">
								{(field) => <field.TextField label="Legal name (optional)" />}
							</form.AppField>
							<form.AppField name="taxId">
								{(field) => <field.TextField label="Tax ID (optional)" />}
							</form.AppField>
							<form.FormError />
							<form.SubmitButton>Create business account</form.SubmitButton>
						</FieldGroup>
					</form.Form>
				</form.AppForm>
			</CardContent>
		</Card>
	);
}
