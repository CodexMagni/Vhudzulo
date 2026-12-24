import type { ComponentProps } from "react";
import type { ListingChoices } from "@/server/services/listings";
import { SelectField } from "./ui/field";

export function SuburbSelect({ suburbs, ...rest }: { suburbs: ListingChoices["suburbs"]; error?: string } & ComponentProps<"select">) {
  return (
    <SelectField label="Suburb" {...rest}>
      <option value="">Choose a suburb</option>
      {[...new Set(suburbs.map((s) => s.place))].map((place) => (
        <optgroup key={place} label={place}>{suburbs.filter((s) => s.place === place).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
      ))}
    </SelectField>
  );
}
