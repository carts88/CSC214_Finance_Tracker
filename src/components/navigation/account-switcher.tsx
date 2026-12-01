import { Link } from "@tanstack/react-router";
import {
	Building2,
	Check,
	ChevronsUpDown,
	Settings2,
	User,
} from "lucide-react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "#/components/ui/sidebar";
import { Skeleton } from "#/components/ui/skeleton";
import type { UserAccountRow } from "#/database/accounts/queries.accounts";
import { useActiveAccount } from "#/hooks/accounts/use-active-account";

/** Personal accounts get a person icon, business accounts a building. */
function AccountIcon({ type }: { type: UserAccountRow["type"] }) {
	return type === "business" ? <Building2 /> : <User />;
}

/**
 * Sidebar control that switches the whole app between the personal account
 * and any business accounts. Every page and the header's add buttons follow
 * the account chosen here.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @returns The account switcher menu.
 */
export function AccountSwitcher() {
	const { accounts, account, setAccountId } = useActiveAccount();
	const { isMobile, setOpenMobile } = useSidebar();

	if (!account || !accounts.data) {
		return accounts.isPending ? (
			<SidebarMenu>
				<SidebarMenuItem>
					<Skeleton className="h-12 w-full rounded-md group-data-[collapsible=icon]:size-8" />
				</SidebarMenuItem>
			</SidebarMenu>
		) : null;
	}

	const personal = accounts.data.filter((a) => a.type === "personal");
	const business = accounts.data.filter((a) => a.type === "business");

	function select(id: string) {
		setAccountId(id);
		setOpenMobile(false);
	}

	function renderItems(list: UserAccountRow[]) {
		return list.map((a) => (
			<DropdownMenuItem key={a.id} onSelect={() => select(a.id)}>
				<AccountIcon type={a.type} />
				<span className="truncate">{a.name}</span>
				{a.id === account?.id && <Check className="ml-auto" />}
			</DropdownMenuItem>
		));
	}

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<SidebarMenuButton
							size="lg"
							tooltip={`Viewing: ${account.name}`}
							className="border bg-background shadow-xs data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground dark:bg-input/30"
						>
							<div className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-accent text-sidebar-accent-foreground [&_svg]:size-4">
								<AccountIcon type={account.type} />
							</div>
							<div className="grid flex-1 text-left text-sm leading-tight">
								<span className="truncate font-medium">{account.name}</span>
								<span className="truncate text-xs text-muted-foreground">
									{account.type === "business" ? "Business" : "Personal"} view
								</span>
							</div>
							<ChevronsUpDown className="ml-auto" />
						</SidebarMenuButton>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
						side={isMobile ? "bottom" : "right"}
						align="start"
						sideOffset={4}
					>
						<DropdownMenuGroup>
							<DropdownMenuLabel className="text-xs text-muted-foreground">
								Personal
							</DropdownMenuLabel>
							{renderItems(personal)}
						</DropdownMenuGroup>
						{business.length > 0 && (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuGroup>
									<DropdownMenuLabel className="text-xs text-muted-foreground">
										Business
									</DropdownMenuLabel>
									{renderItems(business)}
								</DropdownMenuGroup>
							</>
						)}
						<DropdownMenuSeparator />
						<DropdownMenuItem asChild>
							<Link to="/accounts" onClick={() => setOpenMobile(false)}>
								<Settings2 />
								Manage accounts
							</Link>
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
