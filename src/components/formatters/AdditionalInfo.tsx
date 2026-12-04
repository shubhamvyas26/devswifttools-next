import { AdditionalInfoItem } from './additionalInfoData';

interface AdditionalInfoProps {
  items: AdditionalInfoItem[];
  title?: string;
}

/** What the tool does, as hairline notes under the panel (same grammar as the landing page). */
export default function AdditionalInfo({ items, title = 'What it handles' }: AdditionalInfoProps) {
  if (!items?.length) return null;
  return (
    <section className="tool-notes" aria-label={title}>
      <h2>{title}</h2>
      <div className="notes">
        {items.map(item => (
          <div key={item.title}>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
