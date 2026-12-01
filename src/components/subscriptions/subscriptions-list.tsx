import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import type { ExpenseRow } from "#/database/expenses/queries.expenses";
import { type Frequency, frequencyLabel } from "#/database/schemas.recurrence";
import { subscriptionName } from "#/hooks/subscriptions/use-subscriptions";
import { useMoney } from "#/hooks/use-money";
import { formatDate } from "#/lib/utils/formatters/dates";

const MONTHLY_FACTOR: Record<Frequency, number> = {
	never: 0,
	daily: 30.4375,
	weekly: 30.4375 / 7,
	biweekly: 30.4375 / 14,
	monthly: 1,
	every_2_months: 1 / 2,
	every_3_months: 1 / 3,
	every_4_months: 1 / 4,
	every_6_months: 1 / 6,
	yearly: 1 / 12,
};

interface SubscriptionsListProps {
	/** Repeating expenses in the Subscriptions category. */
	subscriptions: ExpenseRow[];
	currency: string;
	onEdit: (subscription: ExpenseRow) => void;
	onCancel: (subscription: ExpenseRow) => void;
	onDelete: (subscription: ExpenseRow) => void;
}

/** Lists subscriptions with monthly, half-year, and annual cost estimates. */
export function SubscriptionsList({
	subscriptions,
	currency,
	onEdit,
	onCancel,
	onDelete,
}: SubscriptionsListProps) {
	const money = useMoney(currency);
	// Still renewing: has a charge ahead of it.
	const active = subscriptions.filter((item) => item.next_occurrence !== null);

	return (
		<div className="flex flex-col gap-6">
			<Card>
				<CardHeader>
					<CardTitle>Projected subscription costs</CardTitle>
				</CardHeader>
				<CardContent className="grid gap-4 sm:grid-cols-3">
					{[1, 6, 12].map((months) => {
						const total = active.reduce(
							(sum, subscription) =>
								sum +
								subscription.amount *
									MONTHLY_FACTOR[subscription.frequency] *
									months,
							0,
						);
						return (
							<div key={months}>
								<p className="text-sm text-muted-foreground">
									{months === 1 ? "Monthly" : `${months} months`}
								</p>
								<p className="text-xl font-semibold">{money.format(total)}</p>
							</div>
						);
					})}
				</CardContent>
			</Card>

			{subscriptions.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center text-muted-foreground">
						No subscriptions recorded.
					</CardContent>
				</Card>
			) : (
				<div className="grid gap-4 md:grid-cols-2">
					{subscriptions.map((subscription) => {
						const monthly =
							subscription.amount * MONTHLY_FACTOR[subscription.frequency];
						const isActive = subscription.next_occurrence !== null;
						return (
							<Card key={subscription.id}>
								<CardHeader className="flex flex-row items-start justify-between gap-3">
									<div>
										<CardTitle>{subscriptionName(subscription)}</CardTitle>
										<p className="text-sm text-muted-foreground">
											{frequencyLabel(subscription.frequency)} ·{" "}
											{isActive ? "active" : "ended"}
										</p>
									</div>
									<Button
										variant="ghost"
										size="sm"
										onClick={() => onEdit(subscription)}
									>
										Edit
									</Button>
								</CardHeader>
								<CardContent className="space-y-3">
									<p>
										<span className="font-semibold">
											{money.format(subscription.amount)}
										</span>{" "}
										per charge · about {money.format(monthly)}/mo
									</p>
									<p className="text-sm text-muted-foreground">
										{subscription.next_occurrence
											? `Next renewal: ${formatDate(subscription.next_occurrence)}`
											: `Ended: ${formatDate(subscription.end_date ?? subscription.occurred_on)}`}
										{isActive &&
											subscription.end_date &&
											` · ends ${formatDate(subscription.end_date)}`}
									</p>
									<div className="flex gap-2">
										{isActive && subscription.end_date === null && (
											<Button
												variant="outline"
												size="sm"
												onClick={() => onCancel(subscription)}
											>
												Cancel
											</Button>
										)}
										<Button
											variant="ghost"
											size="sm"
											onClick={() => onDelete(subscription)}
										>
											Delete record
										</Button>
									</div>
								</CardContent>
							</Card>
						);
					})}
				</div>
			)}
		</div>
	);
}
