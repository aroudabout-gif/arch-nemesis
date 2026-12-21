import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { pageHead, ProsePage } from "@/components/store/prose-page";
import { settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/about")({
  head: () => pageHead("About", "What ARCH NEMESIS is and how it sells and delivers digital goods."),
  component: About,
});

function About() {
  const { data } = useQuery(settingsQuery);
  return (
    <ProsePage
      title="About"
      lead="A marketplace for digital goods, built around verified payment and controlled delivery."
      sections={[
        ...(data?.about ? [{ heading: "Who we are", body: data.about }] : []),
        {
          heading: "How buying works",
          body: "You add products to your cart, check out, and pay through a hosted payment page. We never see or store your card details.",
        },
        {
          heading: "How delivery works",
          body: "Nothing is released until the payment provider confirms your payment to our server. After that your files, keys or instructions appear in your account.",
        },
        {
          heading: "How we protect accounts",
          body: "Sign-ins and payments are logged and monitored for unusual patterns. A flagged event is reviewed by a person before any action is taken on an account.",
        },
      ]}
    />
  );
}
