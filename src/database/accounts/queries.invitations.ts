import { createHash, randomBytes } from "node:crypto";
import type { MembershipRole } from "#/database/accounts/roles";
import { getSql } from "#/database/client";

export interface BusinessInvitationRow {
	id: string;
	email: string;
	role: Exclude<MembershipRole, "owner">;
	expires_at: string;
}

/**
 * Generates a one-time invitation token and its database-safe SHA-256 digest.
 *
 * @returns The raw token for the invite link and its stored hash.
 */
export function createInvitationToken() {
	const token = randomBytes(32).toString("hex");
	return {
		token,
		tokenHash: createHash("sha256").update(token).digest("hex"),
	};
}

/** Hashes an invitation token before comparing it with stored digests. */
function hashInvitationToken(token: string) {
	return createHash("sha256").update(token).digest("hex");
}

/**
 * Creates or refreshes a seven-day invitation for a business account.
 *
 * @param options Account, inviter, invitee, role, and token digest.
 * @returns The persisted invitation metadata.
 * @throws Error if the account is unavailable or the email already has access.
 */
export async function createBusinessInvitation({
	accountId,
	inviterId,
	email,
	role,
	tokenHash,
}: {
	accountId: string;
	inviterId: string;
	email: string;
	role: Exclude<MembershipRole, "owner">;
	tokenHash: string;
}): Promise<BusinessInvitationRow> {
	const sql = getSql();
	const rows = (await sql`
		INSERT INTO business_account_invitations (
			account_id, inviter_id, email, role, token_hash, expires_at
		)
		SELECT
			fa.id, ${inviterId}::uuid, lower(trim(${email})), ${role}::membership_role,
			${tokenHash}, now() + interval '7 days'
		FROM finance_accounts fa
		WHERE fa.id = ${accountId}::uuid
			AND fa.type = 'business'
			AND NOT EXISTS (
				SELECT 1
				FROM account_members am
				JOIN neon_auth."user" u ON u.id = am.user_id
				WHERE am.account_id = fa.id
					AND am.status = 'active'
					AND lower(u.email) = lower(trim(${email}))
			)
		ON CONFLICT (account_id, (lower(email))) WHERE accepted_at IS NULL
		DO UPDATE SET
			inviter_id = EXCLUDED.inviter_id,
			role = EXCLUDED.role,
			token_hash = EXCLUDED.token_hash,
			expires_at = EXCLUDED.expires_at,
			created_at = now()
		RETURNING id, email, role, expires_at
	`) as BusinessInvitationRow[];
	if (!rows[0]) {
		throw new Error(
			"This email already has access, or the business account is unavailable.",
		);
	}
	return rows[0];
}

/**
 * Lists outstanding invitations for a business account.
 *
 * @param accountId Business account identifier.
 * @returns Invitations that have not been accepted.
 */
export async function getBusinessInvitations(
	accountId: string,
): Promise<BusinessInvitationRow[]> {
	const sql = getSql();
	return (await sql`
		SELECT id, email, role, expires_at
		FROM business_account_invitations
		WHERE account_id = ${accountId}::uuid
			AND accepted_at IS NULL
		ORDER BY created_at DESC
	`) as BusinessInvitationRow[];
}

/**
 * Revokes an unaccepted invitation belonging to the specified account.
 *
 * @param options Account and invitation identifiers.
 * @returns True if an invitation was removed.
 */
export async function revokeBusinessInvitation({
	accountId,
	invitationId,
}: {
	accountId: string;
	invitationId: string;
}): Promise<boolean> {
	const sql = getSql();
	const rows = (await sql`
		DELETE FROM business_account_invitations
		WHERE account_id = ${accountId}::uuid
			AND id = ${invitationId}::uuid
			AND accepted_at IS NULL
		RETURNING id
	`) as { id: string }[];
	return rows.length > 0;
}

export interface BusinessInvitationPreview {
	accountId: string;
	accountName: string;
	email: string;
	role: Exclude<MembershipRole, "owner">;
	expiresAt: string;
}

/**
 * Resolves a valid invitation for the signed-in user's email address.
 *
 * @param options Raw token and authenticated user identifier.
 * @returns Invitation details suitable for a confirmation screen.
 * @throws Error if the token is expired, used, invalid, or for another email.
 */
export async function getBusinessInvitationPreview({
	token,
	userId,
}: {
	token: string;
	userId: string;
}): Promise<BusinessInvitationPreview> {
	const sql = getSql();
	const tokenHash = hashInvitationToken(token);
	const rows = (await sql`
		SELECT
			fa.id AS "accountId",
			fa.name AS "accountName",
			invitation.email,
			invitation.role,
			invitation.expires_at AS "expiresAt"
		FROM business_account_invitations invitation
		JOIN finance_accounts fa ON fa.id = invitation.account_id
			AND fa.type = 'business'
		JOIN neon_auth."user" u ON u.id = ${userId}::uuid
		WHERE invitation.token_hash = ${tokenHash}
			AND invitation.accepted_at IS NULL
			AND invitation.expires_at > now()
			AND lower(u.email) = invitation.email
	`) as BusinessInvitationPreview[];
	if (!rows[0]) {
		throw new Error(
			"This invitation is expired, already used, or belongs to a different email address.",
		);
	}
	return rows[0];
}

/**
 * Accepts a valid invitation and adds the user to its business account.
 *
 * @param options Raw token and authenticated user identifier.
 * @returns The joined account's identifier and display name.
 * @throws Error if the invitation is invalid, expired, used, or already joined.
 */
export async function acceptBusinessInvitation({
	token,
	userId,
}: {
	token: string;
	userId: string;
}): Promise<{ accountId: string; accountName: string }> {
	const sql = getSql();
	const tokenHash = hashInvitationToken(token);
	const rows = (await sql`
		WITH eligible AS (
			SELECT invitation.id, invitation.account_id, invitation.role
			FROM business_account_invitations invitation
			JOIN finance_accounts fa ON fa.id = invitation.account_id
				AND fa.type = 'business'
			JOIN neon_auth."user" u ON u.id = ${userId}::uuid
			WHERE invitation.token_hash = ${tokenHash}
				AND invitation.accepted_at IS NULL
				AND invitation.expires_at > now()
				AND lower(u.email) = invitation.email
			FOR UPDATE OF invitation
		), joined AS (
			INSERT INTO account_members (user_id, account_id, role, status)
			SELECT ${userId}::uuid, eligible.account_id, eligible.role, 'active'
			FROM eligible
			ON CONFLICT (user_id, account_id) DO NOTHING
			RETURNING account_id
		), claimed AS (
			UPDATE business_account_invitations invitation
			SET accepted_at = now()
			FROM eligible
			JOIN joined ON joined.account_id = eligible.account_id
			WHERE invitation.id = eligible.id
			RETURNING invitation.account_id
		)
		SELECT fa.id AS "accountId", fa.name AS "accountName"
		FROM claimed
		JOIN finance_accounts fa ON fa.id = claimed.account_id
	`) as { accountId: string; accountName: string }[];
	if (!rows[0]) {
		throw new Error(
			"This invitation is expired, already used, or your account already has access.",
		);
	}
	return rows[0];
}
