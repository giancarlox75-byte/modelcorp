/** Link to a project's conversation: the homeowner thread, or a contractor's private thread. */
export function threadHref(projectId: string, contractorId?: string | null) {
  return `/app/messages?p=${projectId}${contractorId ? `&c=${contractorId}` : ""}`;
}
