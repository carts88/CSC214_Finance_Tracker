import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert";

interface IErrorAlert {
	title: string;
	error: Error;
}

/**
 * Renders an error title and message in a destructive alert.
 *
 * @author CSC214 Finance Tracker Team
 * @version 1.0
 * @since 11/30/2026
 * @param props Alert title and error to present.
 * @returns The error alert element.
 */
export function ErrorAlert({ title, error }: IErrorAlert) {
	return (
		<Alert variant="destructive">
			<AlertCircle />
			<AlertTitle>{title}</AlertTitle>
			<AlertDescription>{error.message}</AlertDescription>
		</Alert>
	);
}
