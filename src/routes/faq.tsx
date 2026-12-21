import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHeading, StoreLayout } from "@/components/store/layout";
import { EmptyPanel } from "@/components/store/product-card";
import { pageHead } from "@/components/store/prose-page";
import { RouteError, RouteNotFound } from "@/components/store/route-error";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { faqsQuery } from "@/lib/queries";

export const Route = createFileRoute("/faq")({
  head: () => pageHead("FAQ", "Answers to common questions about buying and receiving products at ARCH NEMESIS."),
  loader: ({ context }) => context.queryClient.ensureQueryData(faqsQuery),
  component: Faq,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Faq() {
  const { data: faqs } = useSuspenseQuery(faqsQuery);
  return (
    <StoreLayout>
      <PageHeading title="FAQ" lead="Common questions about buying and delivery." />
      <div className="mx-auto max-w-3xl px-4 pb-24">
        {faqs.length === 0 ? (
          <EmptyPanel title="No questions published yet" body="If you need an answer now, open a support ticket.">
            <Button asChild>
              <Link to="/support">Open a ticket</Link>
            </Button>
          </EmptyPanel>
        ) : (
          <Accordion type="single" collapsible className="rounded-xl border bg-card px-5">
            {faqs.map((f) => (
              <AccordionItem key={f.id} value={f.id}>
                <AccordionTrigger className="text-left text-base font-semibold">{f.question}</AccordionTrigger>
                <AccordionContent className="whitespace-pre-line text-muted-foreground">{f.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </div>
    </StoreLayout>
  );
}
