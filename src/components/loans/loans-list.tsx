import { addMonths, format } from "date-fns";
import { Pencil, Trash2 } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import type { LoanRow } from "#/database/loans/queries.loans";
import { useMoney } from "#/hooks/use-money";
import { estimateLoanPayoff } from "#/lib/loan-payoff";
import { formatDate } from "#/lib/utils/formatters/dates";
import { today } from "#/lib/utils/helpers/recurrence";

interface LoansListProps {
	loans: LoanRow[];
	currency: string;
	onEdit: (loan: LoanRow) => void;
	onDelete: (loan: LoanRow) => void;
}

/**
 * Displays current balances and payoff estimates for active loans. The
 * current balance is the entered balance less loan-payment expenses paid so
 * far (shown as "Total paid"). A loan whose payments have covered its whole
 * balance is shown as paid off; one whose payments will cover it shows the
 * scheduled payoff date instead of an estimate.
 */
export function LoansList({
	loans,
	currency,
	onEdit,
	onDelete,
}: LoansListProps) {
	const money = useMoney(currency);

	if (loans.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center text-muted-foreground">
					No active loans. Add one to estimate its payoff timeline.
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="grid gap-4 md:grid-cols-2">
			{loans.map((loan) => {
				const estimate = estimateLoanPayoff({
					balance: loan.remaining_balance,
					annualInterestRate: loan.annual_interest_rate,
					monthlyPayment: loan.payment_amount,
				});
				const payoffDate =
					estimate.months === null
						? null
						: format(addMonths(new Date(), estimate.months), "MMMM yyyy");
				const isPaidOff =
					loan.paid_off_on !== null && loan.paid_off_on <= today();
				const isPayoffScheduled = loan.paid_off_on !== null && !isPaidOff;

				return (
					<Card key={loan.id}>
						<CardHeader className="flex flex-row items-start justify-between gap-3">
							<div>
								<CardTitle className="flex items-center gap-2">
									{loan.name}
									{isPaidOff && <Badge>Paid off</Badge>}
								</CardTitle>
								<p className="mt-1 text-sm text-muted-foreground">
									{(loan.annual_interest_rate * 100).toFixed(2)}% APR
								</p>
							</div>
							<div className="flex gap-1">
								<Button
									variant="ghost"
									size="icon"
									onClick={() => onEdit(loan)}
									aria-label={`Edit ${loan.name}`}
								>
									<Pencil className="h-4 w-4" />
								</Button>
								<Button
									variant="ghost"
									size="icon"
									onClick={() => onDelete(loan)}
									aria-label={`Delete ${loan.name}`}
								>
									<Trash2 className="h-4 w-4 text-destructive" />
								</Button>
							</div>
						</CardHeader>
						<CardContent className="grid gap-3 sm:grid-cols-2">
							<LoanMetric
								label="Current balance"
								value={
									isPaidOff ? "Paid off" : money.format(loan.remaining_balance)
								}
							/>
							<LoanMetric
								label="Original amount"
								value={money.format(loan.principal_amount)}
							/>
							<LoanMetric
								label="Total paid"
								value={money.format(loan.total_paid)}
								hint="From loan payment expenses"
							/>
							{loan.paid_off_on ? (
								<LoanMetric
									label={isPaidOff ? "Paid off on" : "Scheduled payoff"}
									value={formatDate(loan.paid_off_on)}
									hint={
										isPayoffScheduled
											? "Recorded payments cover the rest"
											: undefined
									}
								/>
							) : (
								<>
									<LoanMetric
										label="Planned payment"
										value={`${money.format(loan.payment_amount)}/mo`}
									/>
									<LoanMetric
										label="Estimated payoff"
										value={
											estimate.months === 0
												? "Paid off"
												: payoffDate
													? `${payoffDate} (${estimate.months} months)`
													: "Payment does not cover monthly interest"
										}
									/>
									{estimate.totalInterest !== null && estimate.months !== 0 && (
										<p className="text-sm text-muted-foreground sm:col-span-2">
											Estimated interest remaining:{" "}
											{money.format(estimate.totalInterest)}
										</p>
									)}
								</>
							)}
						</CardContent>
					</Card>
				);
			})}
		</div>
	);
}

function LoanMetric({
	label,
	value,
	hint,
}: {
	label: string;
	value: string;
	hint?: string;
}) {
	return (
		<div>
			<p className="text-xs text-muted-foreground">{label}</p>
			<p className="font-medium">{value}</p>
			{hint && <p className="text-xs text-muted-foreground">{hint}</p>}
		</div>
	);
}
