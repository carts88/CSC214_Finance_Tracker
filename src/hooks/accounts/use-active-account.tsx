import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import { useMyAccounts } from "./use-my-accounts";

/** localStorage key that remembers the last account the user switched to. */
const STORAGE_KEY = "active-account-id";

interface ActiveAccountContextValue {
	/** The signed-in user's accounts query (personal and business). */
	accounts: ReturnType<typeof useMyAccounts>;
	/** The account every page is showing; the first account until one is picked. */
	account: UserAccountRow | undefined;
	/** Switches every page to another account and remembers the choice. */
	setAccountId: (accountId: string) => void;
}

const ActiveAccountContext = createContext<ActiveAccountContextValue | null>(
	null,
);

/**
 * Holds the app-wide personal/business account selection, so the sidebar
 * switcher, the header's add buttons and every page agree on one account.
 * The choice is saved in the browser and restored on the next visit.
 */
export function ActiveAccountProvider({ children }: { children: ReactNode }) {
	const accounts = useMyAccounts();
	const [selectedId, setSelectedId] = useState<string>();

	// Read after mount: localStorage doesn't exist during SSR.
	useEffect(() => {
		try {
			const saved = window.localStorage.getItem(STORAGE_KEY);
			if (saved) setSelectedId(saved);
		} catch {
			// Storage blocked (private mode etc.): fall back to the first account.
		}
	}, []);

	const setAccountId = useCallback((accountId: string) => {
		setSelectedId(accountId);
		try {
			window.localStorage.setItem(STORAGE_KEY, accountId);
		} catch {
			// Not persisted, but still switches for this visit.
		}
	}, []);

	// A saved id that no longer matches (deleted account, other user) falls
	// back to the first account.
	const account =
		accounts.data?.find((a) => a.id === selectedId) ?? accounts.data?.[0];

	return (
		<ActiveAccountContext.Provider value={{ accounts, account, setAccountId }}>
			{children}
		</ActiveAccountContext.Provider>
	);
}

/** The app-wide selected account; must be used under `ActiveAccountProvider`. */
export function useActiveAccount() {
	const ctx = useContext(ActiveAccountContext);
	if (!ctx) {
		throw new Error(
			"useActiveAccount must be used inside ActiveAccountProvider",
		);
	}
	return ctx;
}
