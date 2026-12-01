import { useSession } from "@better-auth-ui/react";
import {
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { acceptBusinessInvitationFn } from "#/database/accounts/server-fn/accept-business-invitation";
import { getBusinessInvitationPreviewFn } from "#/database/accounts/server-fn/get-business-invitation-preview";
import { accountKeys } from "#/hooks/accounts/use-my-accounts";
import { authClient } from "#/lib/auth/client";

/** Route configuration for previewing and accepting business invitations. */
export const Route = createFileRoute("/account-invitation")({
	validateSearch: (search: Record<string, unknown>) => ({
		token: typeof search.token === "string" ? search.token : "",
	}),
	component: AccountInvitationPage,
});

/** Validates, previews, and accepts a business-account invitation token. */
function AccountInvitationPage() {
	const { token } = Route.useSearch();
	const { data: session, isFetching: isSessionLoading } =
		useSession(authClient);
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const validToken = /^[a-f0-9]{64}$/.test(token);
	const preview = useQuery({
		queryKey: ["business-invitation-preview", token, session?.user.id],
		queryFn:
			validToken && session
				? () => getBusinessInvitationPreviewFn({ data: { token } })
				: skipToken,
	});
	const accept = useMutation({
		mutationFn: () => acceptBusinessInvitationFn({ data: { token } }),
		onSuccess: async (account) => {
			await queryClient.invalidateQueries({ queryKey: accountKeys.all });
			toast.success(`Joined ${account.accountName}`);
			await navigate({ to: "/accounts" });
		},
		onError: (error) =>
			toast.error("Couldn't accept the invitation", {
				description: error.message,
			}),
	});

	return (
		<main className="flex min-h-screen items-center justify-center p-4">
			<Card className="w-full max-w-lg">
				<CardHeader>
					<CardTitle>Business account invitation</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-4">
					{!validToken ? (
						<p role="alert" className="text-sm text-destructive">
							This invitation link is invalid.
						</p>
					) : isSessionLoading ? (
						<p className="text-sm text-muted-foreground">
							Checking your sign-in…
						</p>
					) : !session ? (
						<>
							<p className="text-sm text-muted-foreground">
								Sign in or create an account using the email address this
								invitation was sent to. Then return to this page to accept it.
							</p>
							<div className="flex gap-3">
								<a
									className="underline underline-offset-4"
									href="/auth/sign-in"
									target="_blank"
									rel="noreferrer"
								>
									Open sign in
								</a>
								<a
									className="underline underline-offset-4"
									href="/auth/sign-up"
									target="_blank"
									rel="noreferrer"
								>
									Create account
								</a>
							</div>
						</>
					) : preview.isPending ? (
						<p className="text-sm text-muted-foreground">Loading invitation…</p>
					) : preview.isError ? (
						<p role="alert" className="text-sm text-destructive">
							{preview.error.message}
						</p>
					) : (
						<>
							<p>
								You are invited to join{" "}
								<strong>{preview.data.accountName}</strong> as a{" "}
								<strong>{preview.data.role}</strong>.
							</p>
							<p className="text-sm text-muted-foreground">
								Accepting gives the signed-in account ({preview.data.email})
								access to this business account.
							</p>
							<Button
								disabled={accept.isPending}
								onClick={() => accept.mutate()}
							>
								{accept.isPending ? "Joining…" : "Accept invitation"}
							</Button>
						</>
					)}
				</CardContent>
			</Card>
		</main>
	);
}
