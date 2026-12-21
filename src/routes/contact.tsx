import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LifeBuoy, Mail } from "lucide-react";

import { PageHeading, StoreLayout } from "@/components/store/layout";
import { pageHead } from "@/components/store/prose-page";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/contact")({
  head: () => pageHead("Contact", "How to reach ARCH NEMESIS support about an order, a payment or your account."),
  component: Contact,
});

function Contact() {
  const { data } = useQuery(settingsQuery);
  const links = Object.entries((data?.social_links ?? {}) as Record<string, unknown>).filter(
    (e): e is [string, string] => typeof e[1] === "string" && e[1].startsWith("http"),
  );
  return (
    <StoreLayout>
      <PageHeading title="Contact" lead="The fastest way to get help is a support ticket — it stays attached to your account and orders." />
      <div className="mx-auto grid max-w-4xl gap-5 px-4 pb-24 sm:grid-cols-2">
        <div className="rounded-xl glass-panel p-6">
          <LifeBuoy className="size-6 text-primary" />
          <h2 className="mt-4 text-xl font-bold">Support centre</h2>
          <p className="mt-2 text-sm text-muted-foreground">Open a ticket, follow replies and see your ticket history.</p>
          <Button asChild className="mt-5">
            <Link to="/support">Open a ticket</Link>
          </Button>
        </div>
        <div className="rounded-xl glass-panel p-6">
          <Mail className="size-6 text-primary" />
          <h2 className="mt-4 text-xl font-bold">Email</h2>
          {data?.support_email ? (
            <a href={`mailto:${data.support_email}`} className="mt-2 block text-primary hover:underline">
              {data.support_email}
            </a>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">No support email has been published yet. Use a ticket instead.</p>
          )}
          {links.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-3 text-sm">
              {links.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noreferrer" className="capitalize text-muted-foreground hover:text-foreground">
                  {name}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </StoreLayout>
  );
}
