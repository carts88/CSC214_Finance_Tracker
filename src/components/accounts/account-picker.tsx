import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";

interface IAccountPicker {
	accounts: UserAccountRow[];
	value: string;
	onChange: (accountId: string) => void;
}

/**
 * Lets the user choose which finance account is active on the current page.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Available accounts, selected identifier, and selection callback.
 * @returns The account selection control.
 */
export function AccountPicker({ accounts, value, onChange }: IAccountPicker) {
	return (
		<Select value={value} onValueChange={onChange}>
			<SelectTrigger className="w-56" aria-label="Account">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{accounts.map((a) => (
					<SelectItem key={a.id} value={a.id}>
						{a.name}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
