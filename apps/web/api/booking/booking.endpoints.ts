export const bookingEndpoints = {
  create: { endpoint: "/booking" },
  byId: (id: string) => ({ endpoint: `/booking/${encodeURIComponent(id)}` }),
  contactInfo: (id: string) => ({ endpoint: `/booking/${encodeURIComponent(id)}/contact-info` }),
  paymentOptions: (id: string) => ({ endpoint: `/booking/${encodeURIComponent(id)}/payment-options` }),
  summary: (id: string) => ({ endpoint: `/booking/${encodeURIComponent(id)}/summary` }),
} as const;
