import { toast } from "sonner";
import { LoanForm } from "#/components/loans/loan-form";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import type { LoanRow } from "#/database/loans/queries.loans";

interface LoanFormSheetProps {
	account: UserAccountRow;
	open: boolean;
	loan?: LoanRow;
	onClose: () => void;
}

/**
 * Presents the add-or-edit loan form in a side sheet.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Account, open state, optional loan, and close callback.
 * @returns The loan editor sheet.
 */
export function LoanFormSheet({
	account,
	open,
	loan,
	onClose,
}: LoanFormSheetProps) {
	return (
		<Sheet open={open} onOpenChange={(next) => !next && onClose()}>
			<SheetContent className="overflow-y-auto">
				<SheetHeader>
					<SheetTitle>{loan ? "Edit loan" : "Add loan"}</SheetTitle>
					<SheetDescription>
						Record the balance, interest rate, and planned payment to estimate
						your payoff.
					</SheetDescription>
				</SheetHeader>
				<div className="px-4 pb-4">
					<LoanForm
						key={loan?.id ?? "new"}
						accountId={account.id}
						currency={account.base_currency}
						loan={loan}
						onSaved={() => {
							toast.success(loan ? "Loan updated" : "Loan added");
							onClose();
						}}
					/>
				</div>
			</SheetContent>
		</Sheet>
	);
}
