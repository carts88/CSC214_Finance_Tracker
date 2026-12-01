import { cn } from "#/lib/cn";

interface StickyHeaderWrapper extends React.HTMLAttributes<HTMLDivElement> {}

/**
 * Renders children inside a translucent header that sticks below the app header.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Standard div attributes and content for the sticky wrapper.
 * @returns The sticky container element.
 */
export function StickyHeaderWrapper({
	className,
	children,
	...props
}: StickyHeaderWrapper) {
	return (
		<div
			className={cn(
				"sticky top-(--header-height) z-40 border-b border-(--line) bg-(--header-bg) backdrop-blur-lg backdrop-saturate-150",
				className,
			)}
			{...props}
		>
			{children}
		</div>
	);
}
