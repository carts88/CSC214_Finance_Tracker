import { Repeat } from "lucide-react";
import { EmptyState } from "#/components/common/empty-state";
import { ErrorAlert } from "#/components/common/error-alert";
import { ItemList } from "#/components/common/item-list";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import { frequencyLabel } from "#/database/schemas.recurrence";
import { useDashboard } from "#/hooks/dashboard/use-dashboard";
import { useMoney } from "#/hooks/use-money";
import { formatDate } from "#/lib/utils/formatters/dates";

interface ISubscriptionsCard {
	account: UserAccountRow;
}

/** Active subscriptions ordered by their next renewal date. */
export function SubscriptionsCard({ account }: ISubscriptionsCard) {
	const dashboard = useDashboard(account.id);
	const { format } = useMoney(account.base_currency);
	const money = (cents: number) => format(cents, { negative: true });

	return (
		<Card>
			<CardHeader>
				<CardTitle>Active subscriptions</CardTitle>
				<CardDescription>
					Tracked subscription renewals and their monthly equivalent.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{dashboard.isError ? (
					<ErrorAlert
						title="Couldn't load subscriptions"
						error={dashboard.error}
					/>
				) : dashboard.data?.subscriptions.length === 0 ? (
					<EmptyState
						icon={Repeat}
						title="No active subscriptions"
						description="Repeating expenses in the Subscriptions category show up here."
					/>
				) : (
					<ItemList
						loading={dashboard.isPending}
						items={(dashboard.data?.subscriptions ?? []).map((sub) => ({
							key: sub.id,
							title: sub.name,
							subtitle: `${frequencyLabel(sub.frequency)} · next ${formatDate(sub.next_occurrence)}`,
							value: money(sub.amount),
							// Already per-month for monthly ones, so only show it for the rest.
							subvalue:
								sub.frequency === "monthly"
									? undefined
									: `≈ ${money(sub.monthly_cost)}/mo`,
						}))}
						footer={
							dashboard.data && {
								label: `${dashboard.data.subscriptions.length} active`,
								value: `≈ ${money(dashboard.data.summary.subscription_monthly_total)}/mo`,
							}
						}
					/>
				)}
			</CardContent>
		</Card>
	);
}
