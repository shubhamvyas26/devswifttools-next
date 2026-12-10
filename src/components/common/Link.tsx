import { forwardRef, type AnchorHTMLAttributes } from "react";

/**
 * A plain anchor in place of next/link. Pages are static files on Cloudflare's assets (scripts/static-pages.ts),
 * so a click is a full page load that never runs the Worker. next/link would fetch `?_rsc=` instead: a billed
 * Worker request, or HTML that makes Next reload the page anyway. `prefetch` is accepted and ignored.
 */
type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean };

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ prefetch: _prefetch, ...props }, ref) {
  return <a ref={ref} {...props} />;
});

export default Link;
