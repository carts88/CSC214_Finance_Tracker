import { QueryClient } from "@tanstack/react-query";

/** Creates the TanStack Query client context used during router setup. */
export function getContext() {
	const queryClient = new QueryClient();

	return {
		queryClient,
	};
}

/** No-op placeholder; router SSR integration supplies the query provider. */
export default function TanstackQueryProvider() {}
