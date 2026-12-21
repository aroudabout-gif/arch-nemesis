import { createFileRoute } from "@tanstack/react-router";

import { pageHead, ProsePage } from "@/components/store/prose-page";

export const Route = createFileRoute("/refunds")({
  head: () => pageHead("Refund policy", "When a digital purchase from ARCH NEMESIS can be refunded and how to ask for one."),
  component: () => (
    <ProsePage
      title="Refund policy"
      lead="How refunds work for digital products."
      sections={[
        { heading: "Before delivery", body: "If your product has not been delivered yet, you can ask for a full refund." },
        { heading: "After delivery", body: "Digital products cannot be returned once a file has been downloaded or a key revealed, unless the product is faulty or not as described." },
        { heading: "How to ask", body: "Open a support ticket in the Payment category and include your order number. We reply in the ticket." },
        { heading: "How it is paid", body: "Approved refunds go back to the original payment method through the payment provider." },
      ]}
    />
  ),
});
