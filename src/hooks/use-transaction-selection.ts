import { useState } from "react";

/**
 * Checked rows in a page's income, expense, and asset tables. The page passes
 * each set to its card and `DeleteSelectedButton` deletes them from the
 * toolbar.
 *
 * @param resetKey Clears every selection when it changes (pass the active
 * account id so a selection never carries over to another account).
 */
export function useTransactionSelection(resetKey?: string) {
	const [incomes, setIncomes] = useState<Set<string>>(() => new Set());
	const [expenses, setExpenses] = useState<Set<string>>(() => new Set());
	const [assets, setAssets] = useState<Set<string>>(() => new Set());
	const [key, setKey] = useState(resetKey);

	function clear() {
		setIncomes(new Set());
		setExpenses(new Set());
		setAssets(new Set());
	}

	// Reset during render (not in an effect) so stale ids never render.
	if (key !== resetKey) {
		setKey(resetKey);
		clear();
	}

	return {
		incomes,
		setIncomes,
		expenses,
		setExpenses,
		assets,
		setAssets,
		clear,
	};
}
