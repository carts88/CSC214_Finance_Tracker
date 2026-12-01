import { z } from "zod";

/** Validates profile edits and converts optional age/address fields for storage. */
export const profileValuesSchema = z
	.object({
		phone: z
			.string()
			.trim()
			.min(7, "Enter a phone number")
			.max(32, "Phone number is too long")
			.regex(/^[+0-9\s().-]+$/, "Use digits and standard phone punctuation"),
		age: z
			.string()
			.trim()
			.refine(
				(age) =>
					age === "" ||
					(/^\d{1,3}$/.test(age) && Number(age) >= 1 && Number(age) <= 120),
				"Enter an age from 1 to 120",
			),
		address: z.string().trim().max(300, "Address is too long"),
	})
	.refine(
		(profile) => {
			const digits = profile.phone.replace(/\D/g, "").length;
			return digits >= 7 && digits <= 15;
		},
		{ path: ["phone"], message: "Enter 7 to 15 digits" },
	)
	.transform(({ age, address, ...profile }) => ({
		...profile,
		age: age === "" ? null : Number(age),
		address: address || null,
	}));

export type ProfileFormValues = z.input<typeof profileValuesSchema>;
export type ProfileValues = z.output<typeof profileValuesSchema>;

export interface UserProfileRow {
	phone: string;
	age: number | null;
	address: string | null;
	updated_at: string;
}
