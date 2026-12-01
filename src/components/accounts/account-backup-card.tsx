import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { accountBackupSchema } from "#/database/accounts/schemas.account-backup";
import { exportAccountBackupFn } from "#/database/accounts/server-fn/export-account-backup";
import { restoreAccountBackupFn } from "#/database/accounts/server-fn/restore-account-backup";
import { accountKeys } from "#/hooks/accounts/use-my-accounts";

/** Downloads a JSON backup of all accounts the signed-in user can access. */
export function AccountBackupCard() {
	const [isExporting, setIsExporting] = useState(false);
	const [isRestoring, setIsRestoring] = useState(false);
	const fileInput = useRef<HTMLInputElement>(null);
	const queryClient = useQueryClient();

	async function downloadBackup() {
		setIsExporting(true);
		try {
			const backup = await exportAccountBackupFn();
			const blob = new Blob([JSON.stringify(backup, null, 2)], {
				type: "application/json",
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `finance-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
			document.body.append(link);
			link.click();
			link.remove();
			URL.revokeObjectURL(url);
			toast.success("Account backup downloaded");
		} catch (error) {
			toast.error("Couldn't download account backup", {
				description:
					error instanceof Error ? error.message : "Please try again.",
			});
		} finally {
			setIsExporting(false);
		}
	}

	async function restoreBackup(file: File) {
		if (file.size > 10 * 1024 * 1024) {
			toast.error("Backup file is too large", {
				description: "Choose a JSON backup smaller than 10 MB.",
			});
			return;
		}

		setIsRestoring(true);
		try {
			const parsedJson: unknown = JSON.parse(await file.text());
			const parsedBackup = accountBackupSchema.safeParse(parsedJson);
			if (!parsedBackup.success) {
				throw new Error(
					`This backup is invalid: ${parsedBackup.error.issues[0]?.message ?? "check the file format."}`,
				);
			}

			const accountNames = parsedBackup.data.accounts
				.map(({ account }) => account.name)
				.join(", ");
			if (
				!window.confirm(
					`Restore ${parsedBackup.data.accounts.length} account copy/copies (${accountNames})? This creates new accounts and leaves existing data unchanged.`,
				)
			) {
				return;
			}

			const result = await restoreAccountBackupFn({
				data: parsedBackup.data,
			});
			await queryClient.invalidateQueries({ queryKey: accountKeys.all });
			toast.success(
				`Restored ${result.restoredAccounts.length} account copy/copies`,
			);
		} catch (error) {
			toast.error("Couldn't restore account backup", {
				description:
					error instanceof Error ? error.message : "Please try again.",
			});
		} finally {
			setIsRestoring(false);
			if (fileInput.current) fileInput.current.value = "";
		}
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>Data backup</CardTitle>
			</CardHeader>
			<CardContent className="flex flex-col items-start gap-3">
				<p className="text-sm text-muted-foreground">
					Download a JSON copy of your accounts and financial records. Keep it
					somewhere private and secure. Restore creates new account copies and
					leaves existing records and settings unchanged. Restored business
					accounts start with you as the owner; member lists and preferences
					aren't restored.
				</p>
				<div className="flex flex-wrap gap-3">
					<Button
						variant="outline"
						disabled={isExporting || isRestoring}
						onClick={downloadBackup}
					>
						{isExporting ? "Preparing backup…" : "Download account backup"}
					</Button>
					<Button
						variant="secondary"
						disabled={isExporting || isRestoring}
						onClick={() => fileInput.current?.click()}
					>
						{isRestoring ? "Restoring backup…" : "Restore backup"}
					</Button>
					<input
						ref={fileInput}
						type="file"
						accept="application/json,.json"
						className="sr-only"
						aria-label="Choose a finance tracker backup file"
						disabled={isRestoring}
						onChange={(event) => {
							const file = event.currentTarget.files?.[0];
							if (file) void restoreBackup(file);
						}}
					/>
				</div>
			</CardContent>
		</Card>
	);
}
