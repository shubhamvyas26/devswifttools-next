/**
 * Structured Data (JSON-LD) for SEO.
 * Organization and WebSite describe the site once, on the homepage; other pages point at them by @id.
 */
import { CONTACT } from "@/data/site-tools";

export const SITE = 'https://www.devswifttools.com';

interface StructuredDataProps {
  type: 'organization' | 'website' | 'breadcrumb';
  data?: any;
}

export function StructuredData({ type, data }: StructuredDataProps) {
  let schema = {};

  switch (type) {
    case 'organization':
      schema = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': `${SITE}/#org`,
        name: 'DevSwiftTools',
        url: SITE,
        logo: `${SITE}/images/android-chrome-512x512.png`,
        description:
          'Free tools that run entirely in your browser: formatters, converters, PDF, image and video tools, plus free lessons. Nothing you paste is uploaded.',
        sameAs: ['https://github.com/shubhamvyas26/devswifttools', ...CONTACT.profiles.map(([, url]) => url)],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'Customer Support',
          email: CONTACT.email,
          availableLanguage: 'English',
        },
      };
      break;

    case 'website':
      schema = {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        '@id': `${SITE}/#website`,
        name: 'DevSwiftTools',
        url: SITE,
        publisher: { '@id': `${SITE}/#org` },
      };
      break;

    case 'breadcrumb':
      schema = data || {};
      break;
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

/**
 * Generate breadcrumb structured data
 */
export function generateBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${SITE}${item.url}`,
    })),
  };
}
