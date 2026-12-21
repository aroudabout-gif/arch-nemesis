import { createFileRoute } from "@tanstack/react-router";

import { pageHead, ProsePage } from "@/components/store/prose-page";

export const Route = createFileRoute("/terms")({
  head: () => pageHead("Terms of service", "The terms that apply when you use ARCH NEMESIS and buy digital products from it."),
  component: () => (
    <ProsePage
      title="Terms of service"
      lead="The rules for using this store."
      sections={[
        { heading: "Accounts", body: "You need an account to buy. Keep your sign-in details private; you are responsible for activity on your account." },
        { heading: "Purchases", body: "Prices are shown before checkout. An order is complete only once the payment provider confirms payment to us." },
        { heading: "Digital delivery", body: "Products are delivered to your account as downloads, license keys or instructions. Download links expire and are tied to your account." },
        { heading: "Acceptable use", body: "Do not resell, share or redistribute products unless the product's own license allows it. Do not attempt to access other accounts or disrupt the service." },
        { heading: "Account review", body: "Unusual sign-in or payment activity may be flagged for review. A person reviews a flag before any action is taken." },
        { heading: "Changes", body: "These terms may be updated. Continued use of the store after an update means you accept the new terms." },
      ]}
    />
  ),
});
