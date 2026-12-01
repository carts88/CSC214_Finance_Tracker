import type { LinkProps } from "@tanstack/react-router";
import {
	ArrowLeftRight,
	ChartPie,
	Gem,
	Landmark,
	LayoutDashboard,
	type LucideIcon,
	Receipt,
	Repeat,
	Target,
	UsersRound,
} from "lucide-react";

export type NavItem = {
	label: string;
	to: LinkProps["to"];
	icon: LucideIcon;
};

// Add new pages here; they show up in the sidebar (desktop and mobile).
export const NAV_ITEMS: NavItem[] = [
	{ label: "Dashboard", to: "/", icon: LayoutDashboard },
	{ label: "Finance Management", to: "/finance-management", icon: Receipt },
	{ label: "Transactions", to: "/transactions", icon: ArrowLeftRight },
	{ label: "Savings Goals", to: "/goals-management", icon: Target },
	{ label: "Asset Management", to: "/asset-management", icon: Gem },
	{ label: "Loans & Debt", to: "/loans", icon: Landmark },
	{ label: "Subscriptions", to: "/subscriptions", icon: Repeat },
	{ label: "Accounts", to: "/accounts", icon: UsersRound },
	{ label: "Reports", to: "/reports", icon: ChartPie },
];
