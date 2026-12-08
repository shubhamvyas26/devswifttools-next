import NextLink from "next/link";
import { forwardRef, type ComponentPropsWithoutRef } from "react";

/**
 * next/link without automatic prefetch. On Cloudflare every prefetch is a billed Worker request, and the landing page
 * alone has ~800 links: a visit that scrolled it made ~175 prefetches. Pages are static and fast, so a click
 * fetches just the page it opens. Pass prefetch explicitly for the rare link that is almost always clicked.
 * Importing next/link directly is a lint error (see .eslintrc.json).
 */
const Link = forwardRef<HTMLAnchorElement, ComponentPropsWithoutRef<typeof NextLink>>(function Link({ prefetch = false, ...props }, ref) {
  return <NextLink ref={ref} prefetch={prefetch} {...props} />;
});

export default Link;
