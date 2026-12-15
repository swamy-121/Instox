export function returnStrings(status: string): string {
  const map: Record<string, string> = {
    DRAFT: "Draft",
    IN_REVIEW: "In review",
    APPROVED: "Approved",
    PUBLISHED_WAIT_ENTRY: "Waiting for entry",
    ACTIVE: "Active",
    TARGET_1: "Target 1 hit",
    TARGET_2: "Target 2 hit",
    TARGET_3: "Target 3 hit",
    STOPPED: "Stopped",
    EXPIRED: "Expired",
    WITHDRAWN: "Withdrawn",
  };
  return map[status] ?? status;
}
