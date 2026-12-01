import { useSession } from "@better-auth-ui/react";
import {
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { ProfileFormValues } from "#/database/profiles/schemas.profiles";
import { getMyProfileFn } from "#/database/profiles/server-fn/get-my-profile";
import { saveMyProfileFn } from "#/database/profiles/server-fn/save-my-profile";
import { authClient } from "#/lib/auth/client";

export const profileKeys = {
	mine: (userId: string) => ["user-profile", userId] as const,
};

/**
 * Loads the signed-in user's editable profile.
 *
 * @returns The query state and profile data.
 */
export function useMyProfile() {
	const { data: session } = useSession(authClient);
	const userId = session?.user.id;

	return useQuery({
		queryKey: profileKeys.mine(userId ?? ""),
		queryFn: userId ? () => getMyProfileFn() : skipToken,
	});
}

/**
 * Saves the signed-in user's profile and synchronizes its cached query.
 *
 * @returns The mutation controls and status.
 */
export function useSaveMyProfile() {
	const { data: session } = useSession(authClient);
	const userId = session?.user.id ?? "";
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (values: ProfileFormValues) =>
			saveMyProfileFn({ data: values }),
		onSuccess: (profile) =>
			queryClient.setQueryData(profileKeys.mine(userId), profile),
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: profileKeys.mine(userId),
			}),
	});
}
