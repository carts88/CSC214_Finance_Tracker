import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useAppForm } from "#/components/form/use-app-form";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import {
	useAccountMembers,
	useBusinessInvitations,
	useCreateBusinessInvitation,
	useDeleteBusinessAccount,
	useRemoveAccountMember,
	useRevokeBusinessInvitation,
	useUpdateBusinessAccount,
} from "#/hooks/accounts/use-account-management";
import {
	CURRENCY_LABELS,
	isSupportedCurrency,
	SUPPORTED_CURRENCIES,
} from "#/lib/currency";

const updateSchema = z.object({
	name: z.string().trim().min(1, "Enter an account name").max(100),
	baseCurrency: z.enum(SUPPORTED_CURRENCIES),
});

const memberSchema = z.object({
	email: z.email().trim().max(254),
	role: z.enum(["admin", "member", "viewer"]),
});

const defaultInvitationValues: z.input<typeof memberSchema> = {
	email: "",
	role: "member",
};

interface BusinessAccountDetailsProps {
	account: UserAccountRow;
	onDeleted: () => void;
}

/** Provides business-account settings and member access management. */
export function BusinessAccountDetails({
	account,
	onDeleted,
}: BusinessAccountDetailsProps) {
	const canManage = account.role === "owner" || account.role === "admin";
	const isOwner = account.role === "owner";
	const members = useAccountMembers(canManage ? account.id : undefined);
	const invitations = useBusinessInvitations(
		canManage ? account.id : undefined,
	);
	const createInvitation = useCreateBusinessInvitation(account.id);
	const revokeInvitation = useRevokeBusinessInvitation(account.id);
	const removeMember = useRemoveAccountMember(account.id);
	const updateAccount = useUpdateBusinessAccount(account.id);
	const deleteAccount = useDeleteBusinessAccount(account.id);
	const [inviteLink, setInviteLink] = useState<{
		email: string;
		url: string;
	} | null>(null);

	const updateForm = useAppForm({
		defaultValues: {
			name: account.name,
			baseCurrency: isSupportedCurrency(account.base_currency)
				? account.base_currency
				: "USD",
		},
		validators: { onSubmit: updateSchema },
		onSubmit: async ({ value }) => {
			await updateAccount.mutateAsync(value);
			toast.success("Business account updated");
		},
	});

	const invitationForm = useAppForm({
		defaultValues: defaultInvitationValues,
		validators: { onSubmit: memberSchema },
		onSubmit: async ({ value, formApi }) => {
			const invitation = await createInvitation.mutateAsync(value);
			setInviteLink({
				email: invitation.email,
				url: `${window.location.origin}/account-invitation?token=${invitation.token}`,
			});
			formApi.reset();
			toast.success("Invitation link created", {
				description: "Share the link privately with the invited person.",
			});
		},
	});

	async function copyInviteLink() {
		if (!inviteLink) return;
		try {
			await navigator.clipboard.writeText(inviteLink.url);
			toast.success("Invitation link copied");
		} catch (error) {
			toast.error("Couldn't copy the invitation link", {
				description:
					error instanceof Error
						? error.message
						: "Select and copy the link manually.",
			});
		}
	}

	function deleteBusinessAccount() {
		if (
			!window.confirm(
				`Permanently delete "${account.name}" and all of its financial records? This cannot be undone.`,
			)
		) {
			return;
		}
		deleteAccount.mutate(undefined, {
			onSuccess: () => {
				toast.success("Business account and its data deleted");
				onDeleted();
			},
			onError: (error) =>
				toast.error("Couldn't delete business account", {
					description: error.message,
				}),
		});
	}

	return (
		<div className="flex flex-col gap-6">
			<Card>
				<CardHeader>
					<CardTitle>Business account settings</CardTitle>
				</CardHeader>
				<CardContent>
					{canManage ? (
						<updateForm.AppForm>
							<updateForm.Form>
								<FieldGroup>
									<updateForm.AppField name="name">
										{(field) => <field.TextField label="Account name" />}
									</updateForm.AppField>
									<updateForm.AppField name="baseCurrency">
										{(field) => (
											<field.SelectField
												label="Base currency"
												options={SUPPORTED_CURRENCIES.map((code) => ({
													value: code,
													label: `${code} — ${CURRENCY_LABELS[code]}`,
												}))}
											/>
										)}
									</updateForm.AppField>
									<updateForm.FormError />
									<updateForm.SubmitButton>
										Save settings
									</updateForm.SubmitButton>
								</FieldGroup>
							</updateForm.Form>
						</updateForm.AppForm>
					) : (
						<p className="text-sm text-muted-foreground">
							{account.name} · {account.base_currency}
						</p>
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Members</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-5">
					{!canManage ? (
						<p className="text-sm text-muted-foreground">
							Only an owner or admin can manage account members.
						</p>
					) : members.isError ? (
						<p role="alert" className="text-sm text-destructive">
							Couldn't load members: {members.error.message}
						</p>
					) : (
						<ul className="flex flex-col divide-y">
							{(members.data ?? []).map((member) => (
								<li
									key={member.user_id}
									className="flex items-center justify-between gap-3 py-3"
								>
									<div>
										<p className="font-medium">{member.email}</p>
										<p className="text-sm text-muted-foreground">
											{member.role} · {member.status}
										</p>
									</div>
									{member.role !== "owner" && (
										<Button
											variant="ghost"
											size="sm"
											onClick={() => {
												if (
													!window.confirm(
														`Remove ${member.email} from this account?`,
													)
												)
													return;
												removeMember.mutate(member.user_id, {
													onSuccess: () => toast.success("Member removed"),
													onError: (error) =>
														toast.error("Couldn't remove member", {
															description: error.message,
														}),
												});
											}}
										>
											Remove
										</Button>
									)}
								</li>
							))}
						</ul>
					)}

					{canManage && (
						<div className="border-t pt-5">
							<h3 className="mb-3 font-medium">Pending invitations</h3>
							{invitations.isError ? (
								<p role="alert" className="text-sm text-destructive">
									Couldn't load invitations: {invitations.error.message}
								</p>
							) : (
								<ul className="flex flex-col divide-y">
									{(invitations.data ?? []).map((invitation) => {
										const expired =
											new Date(invitation.expires_at).getTime() <= Date.now();
										return (
											<li
												key={invitation.id}
												className="flex items-center justify-between gap-3 py-3"
											>
												<div>
													<p className="font-medium">{invitation.email}</p>
													<p className="text-sm text-muted-foreground">
														{invitation.role} ·{" "}
														{expired
															? "Expired"
															: `Expires ${new Date(invitation.expires_at).toLocaleString()}`}
													</p>
												</div>
												<Button
													variant="ghost"
													size="sm"
													disabled={revokeInvitation.isPending}
													onClick={() => {
														revokeInvitation.mutate(invitation.id, {
															onSuccess: () =>
																toast.success("Invitation revoked"),
															onError: (error) =>
																toast.error("Couldn't revoke invitation", {
																	description: error.message,
																}),
														});
													}}
												>
													Revoke
												</Button>
											</li>
										);
									})}
									{invitations.data?.length === 0 && (
										<li className="py-2 text-sm text-muted-foreground">
											No pending invitations.
										</li>
									)}
								</ul>
							)}
						</div>
					)}

					{canManage && (
						<div className="border-t pt-5">
							<p className="mb-3 text-sm text-muted-foreground">
								Create a seven-day invitation link for the recipient to accept.
								No email is sent; share the link privately. They must use an
								account with the invited email address.
							</p>
							{inviteLink && (
								<div className="mb-4 flex flex-col gap-2 rounded-md border p-3">
									<p className="text-sm">
										Invitation for <strong>{inviteLink.email}</strong>
									</p>
									<div className="flex gap-2">
										<input
											readOnly
											aria-label="Invitation link"
											className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm"
											value={inviteLink.url}
											onFocus={(event) => event.currentTarget.select()}
										/>
										<Button type="button" onClick={() => void copyInviteLink()}>
											Copy link
										</Button>
									</div>
									<p className="text-xs text-muted-foreground">
										This secret link is shown only once. If it is lost, create a
										replacement invitation.
									</p>
								</div>
							)}
							<invitationForm.AppForm>
								<invitationForm.Form>
									<FieldGroup>
										<invitationForm.AppField name="email">
											{(field) => (
												<field.TextField
													label="Invitee email"
													type="email"
													autoComplete="email"
												/>
											)}
										</invitationForm.AppField>
										<invitationForm.AppField name="role">
											{(field) => (
												<field.SelectField
													label="Role"
													options={[
														{ value: "admin", label: "Admin" },
														{ value: "member", label: "Member" },
														{ value: "viewer", label: "Viewer" },
													]}
												/>
											)}
										</invitationForm.AppField>
										<invitationForm.FormError />
										<invitationForm.SubmitButton>
											Create invitation link
										</invitationForm.SubmitButton>
									</FieldGroup>
								</invitationForm.Form>
							</invitationForm.AppForm>
						</div>
					)}
				</CardContent>
			</Card>

			{isOwner && (
				<Card className="border-destructive">
					<CardHeader>
						<CardTitle>Delete business account</CardTitle>
					</CardHeader>
					<CardContent className="flex flex-col items-start gap-3">
						<p className="text-sm text-muted-foreground">
							This permanently deletes this business account and its financial
							records. It does not delete your sign-in account.
						</p>
						<Button
							variant="destructive"
							disabled={deleteAccount.isPending}
							onClick={deleteBusinessAccount}
						>
							Delete business account
						</Button>
					</CardContent>
				</Card>
			)}
		</div>
	);
}
