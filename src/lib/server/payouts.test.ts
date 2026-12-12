import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, state, transfer } = vi.hoisted(() => ({
  rpc: vi.fn(),
  state: { mode: "paystack", configured: false },
  transfer: vi.fn(),
}));

vi.mock("@/lib/server/service", () => ({
  serviceClient: () => ({
    rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { value: state.mode } }) }) }) }),
  }),
}));

vi.mock("@/lib/server/paystack", () => ({
  paystackConfigured: () => state.configured,
  paystackFetch: transfer,
}));

import { processPayouts } from "./payouts";

const payout = { reference: "PO-1", store_id: "store-1", amount: 500000, recipient_code: "RCP-1" };

beforeEach(() => {
  rpc.mockReset();
  transfer.mockReset();
  state.mode = "paystack";
  state.configured = false;
  rpc.mockImplementation(async (name: string) =>
    name === "queue_payouts" ? { data: [payout], error: null } : { data: null, error: null }
  );
});

describe("processPayouts", () => {
  it("never marks a live payout paid when Paystack is missing", async () => {
    const [result] = await processPayouts();
    expect(result.status).toBe("failed");
    expect(transfer).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("mark_payout_result", expect.objectContaining({ p_success: false, p_transfer_code: null }));
  });

  it("simulates only in test mode", async () => {
    state.mode = "test";
    const [result] = await processPayouts();
    expect(result.status).toBe("success");
    expect(transfer).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("mark_payout_result", expect.objectContaining({ p_success: true, p_transfer_code: "TEST" }));
  });
});
