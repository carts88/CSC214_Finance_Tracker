import { toast } from "sonner";
import { SubscriptionForm } from "#/components/subscriptions/subscription-form";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import type { ExpenseRow } from "#/database/expenses/queries.expenses";

interface SubscriptionFormSheetProps {
	account: UserAccountRow;
	open: boolean;
	subscription?: ExpenseRow;
	onClose: () => void;
}

/**
 * Presents the add-or-edit subscription form in a side sheet.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Account, open state, optional subscription, and close callback.
 * @returns The subscription editor sheet.
 */
export function SubscriptionFormSheet({
	account,
	open,
	subscription,
	onClose,
}: SubscriptionFormSheetProps) {
	return (
		<Sheet open={open} onOpenChange={(next) => !next && onClose()}>
			<SheetContent className="overflow-y-auto">
				<SheetHeader>
					<SheetTitle>
						{subscription ? "Edit subscription" : "Add subscription"}
					</SheetTitle>
					<SheetDescription>
						Saved as a repeating expense, so every charge counts toward your
						spending.
					</SheetDescription>
				</SheetHeader>
				<div className="px-4 pb-4">
					<SubscriptionForm
						key={subscription?.id ?? "new"}
						accountId={account.id}
						currency={account.base_currency}
						subscription={subscription}
						onSaved={() => {
							toast.success(
								subscription ? "Subscription updated" : "Subscription added",
							);
							onClose();
						}}
					/>
				</div>
			</SheetContent>
		</Sheet>
	);
}
