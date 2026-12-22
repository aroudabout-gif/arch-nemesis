import { describe, expect, it } from "vitest";

import { orderTotalCents } from "@/lib/format";
import { formatEvent } from "@/lib/discord.server";
import { failedLoginSeverity, maskEmail } from "@/lib/security.server";

describe("order total", () => {
  it("sums unit price times quantity for every line", () => {
    expect(orderTotalCents([{ unitPriceCents: 1999, quantity: 2 }, { unitPriceCents: 500, quantity: 1 }])).toBe(4498);
  });
});

describe("failed sign-in alerts", () => {
  it("stays silent below 5 failures", () => expect(failedLoginSeverity(4)).toBeNull());
  it("is medium from 5 failures", () => expect(failedLoginSeverity(5)).toBe("medium"));
  it("is high from 10 failures", () => expect(failedLoginSeverity(10)).toBe("high"));
});

describe("Discord account masking", () => {
  it("never shows the full email", () => expect(maskEmail("jordan@example.com")).toBe("j***@example.com"));
});

describe("Discord alert text", () => {
  it("cannot ping roles or everyone from event data", () =>
    expect(formatEvent("order.created", { order_number: "AN-1001", note: "@everyone" })).toBe("**🧾 New order**\norder number: AN-1001\nnote: everyone"));
});
