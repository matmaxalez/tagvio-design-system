// Landing potrzebuje wyłącznie treści marketingowej (namespace Public).
export const NAMESPACES = ['Public'] as const;

export type Namespace = (typeof NAMESPACES)[number];
