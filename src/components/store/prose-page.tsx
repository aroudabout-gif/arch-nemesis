import { PageHeading, StoreLayout } from "./layout";

export function ProsePage({ title, lead, sections }: { title: string; lead: string; sections: { heading: string; body: string }[] }) {
  return (
    <StoreLayout>
      <PageHeading title={title} lead={lead} />
      <div className="mx-auto max-w-3xl space-y-8 px-4 pb-24">
        {sections.map((s) => (
          <section key={s.heading}>
            <h2 className="text-xl font-bold">{s.heading}</h2>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{s.body}</p>
          </section>
        ))}
      </div>
    </StoreLayout>
  );
}

export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — ARCH NEMESIS` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — ARCH NEMESIS` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
