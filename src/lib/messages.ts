/** Link to a project's conversation: the homeowner thread, a contractor's private thread, or the staff-only internal thread. */
export function threadHref(projectId: string, contractorId?: string | null, internal = false) {
  if (internal) return `/app/messages?p=${projectId}&ch=internal`;
  return `/app/messages?p=${projectId}${contractorId ? `&c=${contractorId}` : ""}`;
}
