import {
	ChevronDown,
	Gem,
	Landmark,
	type LucideIcon,
	Minus,
	Plus,
	Repeat,
	Target,
} from "lucide-react";
import { Fragment, useState } from "react";
import { AssetFormSheet } from "#/components/asset-management/assets-card/asset-form-sheet";
import { TONES, type Tone } from "#/components/common/stats/tones";
import { ExpenseFormSheet } from "#/components/expense-management/expenses-card/expense-form-sheet";
import { GoalFormSheet } from "#/components/goals/goal-form-sheet";
import { IncomeFormSheet } from "#/components/income-management/incomes-card/income-form-sheet";
import { LoanFormSheet } from "#/components/loans/loan-form-sheet";
import { SubscriptionFormSheet } from "#/components/subscriptions/subscription-form-sheet";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { canWrite } from "#/database/accounts/roles";
import { useActiveAccount } from "#/hooks/accounts/use-active-account";
import { useLoans } from "#/hooks/loans/use-loans";
import { cn } from "#/lib/cn";

/** Per-account loan limit, matching the check the server enforces. */
const MAX_LOANS = 3;

type Adding =
	| "income"
	| "expense"
	| "subscription"
	| "asset"
	| "goal"
	| "loan"
	| null;

function GroupButton({
	icon: Icon,
	label,
	tone,
	disabled,
	title,
	onClick,
}: {
	icon: LucideIcon;
	label: string;
	tone: Tone;
	disabled?: boolean;
	title?: string;
	onClick: () => void;
}) {
	return (
		<Button
			variant="ghost"
			size="sm"
			// Sharp inner corners; the group's border supplies the outer ones.
			className={cn("h-full rounded-none px-3 font-medium", TONES[tone].hover)}
			disabled={disabled}
			aria-label={label}
			title={title ?? label}
			onClick={onClick}
		>
			<Icon className={TONES[tone].text} strokeWidth={2.5} />
			{/* Icon-only on narrow screens so the header doesn't wrap. */}
			<span className="hidden lg:inline">{label}</span>
		</Button>
	);
}

/**
 * The header's add buttons, shown on every page for the account chosen in
 * the sidebar: income, expense and subscription in one joined group, plus a
 * "More" menu for assets, goals and loans. Each opens its form in a sheet.
 * Hidden for viewers, who can't add records.
 */
export function GlobalAddActions() {
	const { account } = useActiveAccount();
	const [adding, setAdding] = useState<Adding>(null);
	const loans = useLoans(account?.id);

	if (!account || !canWrite(account.role)) return null;

	const loanLimitReached = (loans.data?.length ?? 0) >= MAX_LOANS;
	const close = () => setAdding(null);

	return (
		<>
			<fieldset
				aria-label={`Add to ${account.name}`}
				className="flex h-8 items-stretch divide-x overflow-hidden rounded-md border bg-background shadow-xs dark:bg-input/30"
			>
				<GroupButton
					icon={Plus}
					label="Add income"
					tone="positive"
					onClick={() => setAdding("income")}
				/>
				<GroupButton
					icon={Minus}
					label="Add expense"
					tone="negative"
					onClick={() => setAdding("expense")}
				/>
				<GroupButton
					icon={Repeat}
					label="Add subscription"
					tone="neutral"
					onClick={() => setAdding("subscription")}
				/>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button
							variant="ghost"
							size="sm"
							className="h-full rounded-none px-2 font-medium"
							aria-label="More things to add"
						>
							<span className="hidden lg:inline">More</span>
							<ChevronDown />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="min-w-44">
						<DropdownMenuItem onSelect={() => setAdding("asset")}>
							<Gem />
							Add asset
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={() => setAdding("goal")}>
							<Target />
							Add savings goal
						</DropdownMenuItem>
						<DropdownMenuItem
							disabled={loanLimitReached}
							onSelect={() => setAdding("loan")}
						>
							<Landmark />
							{loanLimitReached
								? `Add loan (limit of ${MAX_LOANS} reached)`
								: "Add loan"}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</fieldset>

			{/* Keyed per account so a half-filled form resets when switching. */}
			<Fragment key={account.id}>
				<IncomeFormSheet
					account={account}
					open={adding === "income"}
					onClose={close}
				/>
				<ExpenseFormSheet
					account={account}
					open={adding === "expense"}
					onClose={close}
				/>
				<SubscriptionFormSheet
					account={account}
					open={adding === "subscription"}
					onClose={close}
				/>
				<AssetFormSheet
					account={account}
					open={adding === "asset"}
					onClose={close}
				/>
				<GoalFormSheet
					account={account}
					open={adding === "goal"}
					onClose={close}
				/>
				<LoanFormSheet
					account={account}
					open={adding === "loan"}
					onClose={close}
				/>
			</Fragment>
		</>
	);
}
