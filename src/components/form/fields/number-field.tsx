import type { ComponentProps } from "react";
import { Input } from "#/components/ui/input";
import {
	type BaseFieldProps,
	FieldShell,
	useFieldControl,
} from "../field-shell";

type NumberFieldProps = BaseFieldProps &
	Omit<
		ComponentProps<typeof Input>,
		"id" | "name" | "value" | "onChange" | "onBlur"
	>;

/** Numeric input bound to a TanStack Form number field. */
export function NumberField({
	label,
	description,
	...inputProps
}: NumberFieldProps) {
	const { field, id, invalid, controlProps } = useFieldControl<number>({
		description,
	});

	return (
		<FieldShell
			id={id}
			invalid={invalid}
			label={label}
			description={description}
		>
			<Input
				{...inputProps}
				{...controlProps}
				type="number"
				name={field.name}
				value={field.state.value ?? ""}
				onBlur={field.handleBlur}
				onChange={(event) =>
					field.handleChange(
						event.target.value === "" ? 0 : Number(event.target.value),
					)
				}
			/>
		</FieldShell>
	);
}
