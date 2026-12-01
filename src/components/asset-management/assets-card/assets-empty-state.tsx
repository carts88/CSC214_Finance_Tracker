import { Gem } from "lucide-react";

/**
 * Explains that no asset records have been added yet.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The empty-state message for asset tracking.
 */
export function AssetsEmptyState() {
	return (
		<div className="flex flex-col items-center gap-2 py-12 text-center">
			<Gem className="size-10 text-muted-foreground" />
			<p className="font-medium">No assets yet</p>
			<p className="text-sm text-muted-foreground">
				Assets you add will show up here.
			</p>
		</div>
	);
}
