import { z } from "zod";
import { notFound } from "@/server/errors";

/** A malformed ID gets the same answer as an unknown one. */
export function uuid(value: string) {
  if (!z.uuid().safeParse(value).success) throw notFound();
  return value;
}
