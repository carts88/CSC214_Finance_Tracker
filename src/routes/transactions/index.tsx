import { useSession } from "@better-auth-ui/react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AccountPicker } from "#/components/accounts/account-picker";
import { ErrorAlert } from "#/components/common/error-alert";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { type Frequency, frequencyLabel } from "#/database/schemas.recurrence";
import { useMyAccounts } from "#/hooks/accounts/use-my-accounts";
import { useExpenses } from "#/hooks/expenses/use-expenses";
import { useIncomes } from "#/hooks/incomes/use-incomes";
import { useMoney } from "#/hooks/use-money";
import { authClient } from "#/lib/auth/client";
import { formatDate } from "#/lib/utils/formatters/dates";

type TransactionType = "all" | "income" | "expense";

interface TransactionRecord {
	id: string;
	type: Exclude<TransactionType, "all">;
	date: string;
	title: string;
	detail: string | null;
	amount: number;
	frequency: Frequency;
	endDate: string | null;
	nextOccurrence: string | null;
}

/** Route configuration for the account-scoped transaction history. */
export const Route = createFileRoute("/transactions/")({
	component: TransactionsPage,
});

/** Combines income and expense records into a searchable, filterable history. */
function TransactionsPage() {
	const navigate = useNavigate();
	const { data: session, isFetching } = useSession(authClient);
	const signedOut = !session && !isFetching;
	const accounts = useMyAccounts();
	const [selectedId, setSelectedId] = useState<string>();
	const [typeFilter, setTypeFilter] = useState<TransactionType>("all");
	const [search, setSearch] = useState("");

	useEffect(() => {
		if (signedOut) {
			void navigate({ to: "/auth/$path", params: { path: "sign-in" } });
		}
	}, [signedOut, navigate]);

	const account =
		accounts.data?.find((item) => item.id === selectedId) ?? accounts.data?.[0];
	const incomes = useIncomes(account?.id);
	const expenses = useExpenses(account?.id);
	const money = useMoney(account?.base_currency ?? "USD");

	if (!session) return null;

	const records: TransactionRecord[] = [
		...(incomes.data ?? []).map((income) => ({
			id: income.id,
			type: "income" as const,
			date: income.occurred_on,
			title: income.source,
			detail: null,
			amount: income.amount,
			frequency: income.frequency,
			endDate: income.end_date,
			nextOccurrence: income.next_occurrence,
		})),
		...(expenses.data ?? []).map((expense) => ({
			id: expense.id,
			type: "expense" as const,
			date: expense.occurred_on,
			title: expense.category,
			detail: expense.description,
			amount: expense.amount,
			frequency: expense.frequency,
			endDate: expense.end_date,
			nextOccurrence: expense.next_occurrence,
		})),
	];
	const normalizedSearch = search.trim().toLowerCase();
	const visibleRecords = records
		.filter((record) => typeFilter === "all" || record.type === typeFilter)
		.filter(
			(record) =>
				!normalizedSearch ||
				`${record.title} ${record.detail ?? ""}`
					.toLowerCase()
					.includes(normalizedSearch),
		)
		.sort(
			(a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
		);

	return (
		<div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div>
					<h1 className="text-3xl font-bold">Transactions</h1>
					<p className="text-sm text-muted-foreground">
						Income and expense records, including recurring schedules.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					{accounts.data && accounts.data.length > 1 && account && (
						<AccountPicker
							accounts={accounts.data}
							value={account.id}
							onChange={setSelectedId}
						/>
					)}
					<Button asChild variant="outline">
						<Link to="/finance-management">Manage income &amp; expenses</Link>
					</Button>
				</div>
			</div>

			{accounts.isError ? (
				<ErrorAlert
					title="Couldn't load your accounts"
					error={accounts.error}
				/>
			) : accounts.isPending ? (
				<Card>
					<CardContent className="py-12 text-center text-muted-foreground">
						Loading transactions...
					</CardContent>
				</Card>
			) : !account ? (
				<Card>
					<CardContent className="py-12 text-center text-muted-foreground">
						No finance accounts are available yet.
					</CardContent>
				</Card>
			) : incomes.isError ? (
				<ErrorAlert title="Couldn't load income" error={incomes.error} />
			) : expenses.isError ? (
				<ErrorAlert title="Couldn't load expenses" error={expenses.error} />
			) : incomes.isPending || expenses.isPending ? (
				<Card>
					<CardContent className="py-12 text-center text-muted-foreground">
						Loading transactions...
					</CardContent>
				</Card>
			) : (
				<Card>
					<CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<CardTitle>{account.name} transactions</CardTitle>
							<CardDescription>
								{visibleRecords.length}{" "}
								{visibleRecords.length === 1 ? "record" : "records"} shown
							</CardDescription>
						</div>
						<div className="flex flex-wrap gap-2">
							<Input
								aria-label="Search transactions"
								className="w-full sm:w-56"
								onChange={(event) => setSearch(event.target.value)}
								placeholder="Search records..."
								value={search}
							/>
							<Select
								value={typeFilter}
								onValueChange={(value) => {
									if (
										value === "all" ||
										value === "income" ||
										value === "expense"
									) {
										setTypeFilter(value);
									}
								}}
							>
								<SelectTrigger
									aria-label="Filter by transaction type"
									className="w-36"
								>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">All types</SelectItem>
									<SelectItem value="income">Income</SelectItem>
									<SelectItem value="expense">Expenses</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</CardHeader>
					<CardContent>
						{visibleRecords.length === 0 ? (
							<p className="py-8 text-center text-sm text-muted-foreground">
								{records.length === 0
									? "No income or expense records yet."
									: "No records match these filters."}
							</p>
						) : (
							<div className="overflow-x-auto">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Date</TableHead>
											<TableHead>Type</TableHead>
											<TableHead>Record</TableHead>
											<TableHead>Repeats</TableHead>
											<TableHead className="text-right">Amount</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{visibleRecords.map((record) => (
											<TableRow key={`${record.type}:${record.id}`}>
												<TableCell className="whitespace-nowrap">
													{formatDate(record.date)}
												</TableCell>
												<TableCell>
													<span
														className={
															record.type === "income"
																? "text-emerald-700 dark:text-emerald-400"
																: "text-destructive"
														}
													>
														{record.type === "income" ? "Income" : "Expense"}
													</span>
												</TableCell>
												<TableCell>
													<div>{record.title}</div>
													{record.detail && (
														<div className="max-w-xs truncate text-sm text-muted-foreground">
															{record.detail}
														</div>
													)}
												</TableCell>
												<TableCell className="whitespace-nowrap">
													{record.frequency === "never"
														? "One-time"
														: `${frequencyLabel(record.frequency)}${
																record.nextOccurrence
																	? ` · next ${formatDate(record.nextOccurrence)}`
																	: record.endDate
																		? ` · ended ${formatDate(record.endDate)}`
																		: ""
															}`}
												</TableCell>
												<TableCell className="text-right tabular-nums">
													{money.format(record.amount, {
														negative: record.type === "expense",
													})}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>
						)}
					</CardContent>
				</Card>
			)}
		</div>
	);
}
