import { toast } from "sonner";
import { useAppForm } from "#/components/form/use-app-form";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import type { UserProfileRow } from "#/database/profiles/schemas.profiles";
import { profileValuesSchema } from "#/database/profiles/schemas.profiles";
import { useMyProfile, useSaveMyProfile } from "#/hooks/profiles/use-profile";

/**
 * Loads and displays the signed-in user's editable profile details.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The profile card with loading, error, and edit states.
 */
export function ProfileCard() {
	const profile = useMyProfile();

	return (
		<Card>
			<CardHeader>
				<CardTitle>Profile details</CardTitle>
				<CardDescription>
					Your phone number is required. Age and address are optional.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{profile.isPending ? (
					<p className="text-sm text-muted-foreground">Loading profile…</p>
				) : profile.isError ? (
					<p role="alert" className="text-sm text-destructive">
						Couldn't load profile details: {profile.error.message}
					</p>
				) : (
					<ProfileForm
						key={profile.data?.updated_at ?? "new-profile"}
						profile={profile.data}
					/>
				)}
			</CardContent>
		</Card>
	);
}

function ProfileForm({ profile }: { profile: UserProfileRow | null }) {
	const saveProfile = useSaveMyProfile();
	const form = useAppForm({
		defaultValues: {
			phone: profile?.phone ?? "",
			age: profile?.age?.toString() ?? "",
			address: profile?.address ?? "",
		},
		validators: { onSubmit: profileValuesSchema },
		onSubmit: async ({ value }) => {
			try {
				await saveProfile.mutateAsync(value);
				toast.success("Profile details saved");
			} catch (error) {
				toast.error("Couldn't save profile details", {
					description:
						error instanceof Error ? error.message : "Please try again.",
				});
			}
		},
	});

	return (
		<form.AppForm>
			<form.Form>
				<FieldGroup>
					<form.AppField name="phone">
						{(field) => (
							<field.TextField
								label="Phone number"
								type="tel"
								autoComplete="tel"
								placeholder="+1 555 123 4567"
							/>
						)}
					</form.AppField>
					<form.AppField name="age">
						{(field) => (
							<field.TextField
								label="Age (optional)"
								type="number"
								min={1}
								max={120}
								autoComplete="off"
							/>
						)}
					</form.AppField>
					<form.AppField name="address">
						{(field) => (
							<field.TextareaField
								label="Address (optional)"
								autoComplete="street-address"
								maxLength={300}
							/>
						)}
					</form.AppField>
					<form.FormError />
					<form.SubmitButton>Save profile</form.SubmitButton>
				</FieldGroup>
			</form.Form>
		</form.AppForm>
	);
}
