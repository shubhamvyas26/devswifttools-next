/**
 * Structured Data (JSON-LD) for SEO
 * Helps Google understand your site structure and show rich results
 */

interface StructuredDataProps {
  type: 'organization' | 'website' | 'breadcrumb' | 'softwareApplication';
  data?: any;
}

export function StructuredData({ type, data }: StructuredDataProps) {
  let schema = {};

  switch (type) {
    case 'organization':
      schema = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'DevSwiftTools',
        url: 'https://devswifttools.com',
        logo: 'https://devswifttools.com/favicon.svg',
        description:
          'Free online developer tools for formatting, converting, and generating data. Privacy-first, client-side processing.',
        sameAs: [
          'https://github.com/devswifttools',
          'https://twitter.com/devswifttools',
          'https://linkedin.com/company/devswifttools',
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'Customer Support',
          email: 'support@devswifttools.com',
          availableLanguage: 'English',
        },
      };
      break;

    case 'website':
      schema = {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'DevSwiftTools',
        url: 'https://devswifttools.com',
        description:
          'Free online developer tools including JSON formatter, XML formatter, YAML formatter, converters, generators, and diff checker.',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: 'https://devswifttools.com/docs?q={search_term_string}',
          },
          'query-input': 'required name=search_term_string',
        },
        mainEntity: {
          '@type': 'ItemList',
          name: 'Developer Tools',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Formatters',
              url: 'https://devswifttools.com/formatters',
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Converters',
              url: 'https://devswifttools.com/converters',
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: 'Generators',
              url: 'https://devswifttools.com/generators',
            },
            {
              '@type': 'ListItem',
              position: 4,
              name: 'Diff Checker',
              url: 'https://devswifttools.com/tools/diffchecker',
            },
          ],
        },
      };
      break;

    case 'softwareApplication':
      schema = {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'DevSwiftTools',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Web Browser',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.8',
          ratingCount: '1250',
          bestRating: '5',
          worstRating: '1',
        },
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
      item: `https://devswifttools.com${item.url}`,
    })),
  };
}
