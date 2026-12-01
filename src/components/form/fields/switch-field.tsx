import { Switch } from "#/components/ui/switch";
import {
	type BaseFieldProps,
	FieldShell,
	useFieldControl,
} from "../field-shell";

type SwitchFieldProps = BaseFieldProps & { disabled?: boolean };

/** On/off switch bound to a `boolean` field, with the label beside it. */
export function SwitchField({
	label,
	description,
	disabled,
}: SwitchFieldProps) {
	const { field, id, invalid, controlProps } = useFieldControl<boolean>({
		description,
	});

	return (
		<FieldShell
			id={id}
			invalid={invalid}
			label={label}
			description={description}
			orientation="horizontal"
		>
			<Switch
				{...controlProps}
				name={field.name}
				disabled={disabled}
				checked={field.state.value ?? false}
				onCheckedChange={(checked) => field.handleChange(checked)}
				onBlur={field.handleBlur}
			/>
		</FieldShell>
	);
}
