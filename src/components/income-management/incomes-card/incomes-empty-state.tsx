import { Wallet } from "lucide-react";

/**
 * Explains that no income records have been added yet.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The empty-state message for income tracking.
 */
export function IncomesEmptyState() {
	return (
		<div className="flex flex-col items-center gap-2 py-12 text-center">
			<Wallet className="size-10 text-muted-foreground" />
			<p className="font-medium">No income yet</p>
			<p className="text-sm text-muted-foreground">
				Income you add will show up here.
			</p>
		</div>
	);
}
