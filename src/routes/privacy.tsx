import { createFileRoute } from "@tanstack/react-router";

import { pageHead, ProsePage } from "@/components/store/prose-page";

export const Route = createFileRoute("/privacy")({
  head: () => pageHead("Privacy policy", "What personal data ARCH NEMESIS collects, why, and how you can have it removed."),
  component: () => (
    <ProsePage
      title="Privacy policy"
      lead="What we collect and why."
      sections={[
        { heading: "What we collect", body: "Your email address and display name, your orders and payment status, support tickets you send us, and security records of sign-ins (time, browser, and network address)." },
        { heading: "What we never collect", body: "Card numbers, security codes and banking credentials are handled by the payment provider and never reach our servers." },
        { heading: "Why we collect it", body: "To deliver what you buy, answer support requests, and detect misuse of accounts and payments." },
        { heading: "Who sees it", body: "Store staff, limited by their role. Security events are sent to a private staff channel with account identifiers masked." },
        { heading: "Your choices", body: "You can update your profile in your account. To have your account and data deleted, open a support ticket." },
      ]}
    />
  ),
});
