import type { ClassValue } from "clsx";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combines conditional class values and resolves conflicting Tailwind classes.
 *
 * @param inputs Class strings, conditional values, or nested class collections.
 * @returns A normalized class string with conflicting utilities merged.
 */
export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}
