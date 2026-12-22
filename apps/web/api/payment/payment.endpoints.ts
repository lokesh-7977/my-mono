export const paymentEndpoints = {
  createOrder: { endpoint: "/payment/create-order" },
  verify: { endpoint: "/payment/verify" },
} as const;
