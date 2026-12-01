import { getSql } from "#/database/client";
import type {
	ProfileValues,
	UserProfileRow,
} from "#/database/profiles/schemas.profiles";

/** Returns the caller's profile, if one has been saved. */
export async function getUserProfile(
	userId: string,
): Promise<UserProfileRow | null> {
	const sql = getSql();
	const rows = (await sql`
		SELECT phone, age, address, updated_at
		FROM user_profiles
		WHERE user_id = ${userId}::uuid
	`) as UserProfileRow[];
	return rows[0] ?? null;
}

/** Creates or updates the caller's profile details. */
export async function upsertUserProfile(
	userId: string,
	profile: ProfileValues,
): Promise<UserProfileRow> {
	const sql = getSql();
	const rows = (await sql`
		INSERT INTO user_profiles (user_id, phone, age, address)
		VALUES (${userId}::uuid, ${profile.phone}, ${profile.age}, ${profile.address})
		ON CONFLICT (user_id) DO UPDATE SET
			phone = EXCLUDED.phone,
			age = EXCLUDED.age,
			address = EXCLUDED.address,
			updated_at = now()
		RETURNING phone, age, address, updated_at
	`) as UserProfileRow[];
	if (!rows[0]) throw new Error("Profile could not be saved");
	return rows[0];
}
