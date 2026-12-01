import { AssetTableSkeleton } from "#/components/asset-management/asset-table/asset-table-skeleton";
import { Card, CardContent, CardHeader } from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";

/**
 * Shows the placeholder layout while account assets are loading.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The asset card loading skeleton.
 */
export function AssetsCardSkeleton() {
	return (
		<Card>
			<CardHeader>
				<Skeleton className="h-6 w-48" />
				<Skeleton className="h-4 w-72" />
			</CardHeader>
			<CardContent>
				<AssetTableSkeleton />
			</CardContent>
		</Card>
	);
}
