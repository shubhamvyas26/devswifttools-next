import { AdditionalInfoItem } from './additionalInfoData';

interface AdditionalInfoProps {
  items: AdditionalInfoItem[];
  title?: string;
}

/** What the tool does, as hairline notes under the panel (same grammar as the landing page). */
export default function AdditionalInfo({ items, title = 'What it handles' }: AdditionalInfoProps) {
  if (!items?.length) return null;
  return (
    <section className="doc-row doc-first" aria-label={title}>
      <h2>{title}</h2>
      <dl className="doc-feats">
        {items.map(item => (
          <div key={item.title}>
            <dt>{item.title}</dt>
            <dd>{item.description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
