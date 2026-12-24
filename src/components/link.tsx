import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * Use this instead of next/link. Pages here are made per visitor, so loading every linked page
 * in advance would cost people mobile data and make the server do about ten times the work.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
