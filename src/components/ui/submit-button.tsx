"use client";
import { useSyncExternalStore, type ComponentProps } from "react";
import { Button } from "./button";

const never = () => () => {};

/**
 * For forms that are sent by a script. Off until the page's scripts have loaded: before that,
 * a tap on a slow phone would reload the page and lose everything the person typed.
 */
export function SubmitButton({ disabled, ...rest }: Omit<ComponentProps<typeof Button>, "type">) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  return <Button type="submit" disabled={disabled || !ready} {...rest} />;
}
