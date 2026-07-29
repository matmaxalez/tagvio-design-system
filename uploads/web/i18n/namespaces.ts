// The full set of translation namespaces. One JSON file per namespace per
// locale lives under messages/<locale>/<Namespace>.json. Declaring the list here
// (rather than globbing) lets parallel work own distinct namespace files without
// touching a shared catalog, and gives the loader a stable set to assemble.
export const NAMESPACES = [
  'Common',
  'Nav',
  'Auth',
  'Dashboard',
  'Content',
  'Compose',
  'Calendar',
  'Scheduler',
  'Media',
  'Analytics',
  'Competitors',
  'Comments',
  'SocialAccounts',
  'Agency',
  'Settings',
  'Profile',
  'AuditLogs',
  'Approvals',
  'Onboarding',
  'Notifications',
  'Dialog',
  'Billing',
  'Shared',
] as const;

export type Namespace = (typeof NAMESPACES)[number];
