import { RESOURCE_COLLECTIONS } from "@/data/resources.registry";

const fileName = (path: string) => path.split("/").pop() ?? path;
const downloadCount = RESOURCE_COLLECTIONS.reduce((n, c) => n + c.resources.length, 0);

/** Free PDFs and notes, as hairline rows: what it is, format and size, then View (PDFs) and Download. */
export default function Downloads() {
  return (
    <section aria-labelledby="downloads">
      <div className="section-h">
        <h2 id="downloads">Free downloads</h2>
        <small>{downloadCount} files</small>
      </div>
      <p className="hub-lede">Study material on system design and Go. Free to download, no sign-in.</p>
      {RESOURCE_COLLECTIONS.map((c) => (
        <div key={c.id} className="hub-cat">
          <h3>{c.title} <small>{c.resources.length}</small></h3>
          <ul className="list cols">
            {c.resources.map((r) => (
              <li key={r.id}>
                <div className="item">
                  <h3>{r.title}</h3>
                  <p className="clamp2">{r.description}</p>
                  <span className="meta-line">
                    {r.format} · {r.size}
                    <span className="dl">
                      {r.format === "PDF" && <a href={r.file} target="_blank" rel="noopener noreferrer" aria-label={`View ${r.title} (opens in a new tab)`}>View</a>}
                      <a href={r.file} download={fileName(r.file)} aria-label={`Download ${r.title}, ${r.format}, ${r.size}`}>Download</a>
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

