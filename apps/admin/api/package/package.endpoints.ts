export const packageEndpoints = {
  create: { key: "package-create", endpoint: "/package" },
  draft: (id: string) => ({ key: "package-draft", endpoint: `/package/${encodeURIComponent(id)}` }),
  basics: (id: string) => ({ key: "package-basics", endpoint: `/package/${encodeURIComponent(id)}/basics` }),
  creationContexts: { key: "package-creation-contexts", endpoint: "/package/creation-contexts" },
} as const;
