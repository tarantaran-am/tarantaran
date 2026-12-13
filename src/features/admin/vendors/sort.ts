// Sorting of the admin vendor table by a column header. It lives in the URL (?sort=&dir=) next to the
// filters; with no sort the list keeps the query's own order (newest first).

export const VENDOR_SORT_COLUMNS = [
  "name",
  "category",
  "photos",
  "shown",
  "verified",
  "removal",
  "reply",
  "owner",
] as const;

export type VendorSortColumn = (typeof VENDOR_SORT_COLUMNS)[number];
export type SortDirection = "asc" | "desc";
export type VendorSort = { column: VendorSortColumn; direction: SortDirection } | null;

// Counts read best biggest first, so the first click on them sorts descending; text columns go A→Z.
export const FIRST_DIRECTION: Record<VendorSortColumn, SortDirection> = {
  name: "asc",
  category: "asc",
  photos: "desc",
  // The flag columns start with the vendors that have the mark, the earliest first.
  shown: "asc",
  verified: "asc",
  removal: "asc",
  reply: "asc",
  owner: "asc",
};

export function parseVendorSort(sort: unknown, dir: unknown): VendorSort {
  const column = VENDOR_SORT_COLUMNS.find((value) => value === sort);
  if (!column) return null;
  const direction: SortDirection = dir === "asc" || dir === "desc" ? dir : FIRST_DIRECTION[column];
  return { column, direction };
}

// A click on the sorted column flips it; a click on another column starts that one in its first direction.
export function nextVendorSort(current: VendorSort, column: VendorSortColumn): NonNullable<VendorSort> {
  if (current?.column === column) return { column, direction: current.direction === "asc" ? "desc" : "asc" };
  return { column, direction: FIRST_DIRECTION[column] };
}

type SortableVendor = {
  nameRu: string;
  hiddenAt: Date | null;
  verifiedAt: Date | null;
  removalRequestedAt: Date | null;
  awaitingReplyAt: Date | null;
  claimToken: string | null;
  application: { account: { email: string } } | null;
  _count: { photos: number };
};

type Key = string | number;

const collator = new Intl.Collator("ru", { sensitivity: "base", numeric: true });

function compareKeys(a: Key[], b: Key[]) {
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    const diff = typeof x === "string" && typeof y === "string" ? collator.compare(x, y) : Number(x) - Number(y);
    if (diff !== 0) return diff;
  }
  return 0;
}

// Ascending: vendors with the mark first, the earliest date first; `markLast` puts them after the rest.
function dated(date: Date | null, markLast = false): Key[] {
  return date ? [markLast ? 1 : 0, date.getTime()] : [markLast ? 0 : 1, 0];
}

// Ties keep the incoming order: Array.prototype.sort is stable.
export function sortVendors<T extends SortableVendor>(
  vendors: T[],
  sort: VendorSort,
  categoryText: (vendor: T) => string,
): T[] {
  if (!sort) return vendors;

  const keyOf = (vendor: T): Key[] => {
    switch (sort.column) {
      case "name":
        return [vendor.nameRu];
      case "category":
        return [categoryText(vendor)];
      case "photos":
        return [vendor._count.photos];
      case "shown":
        // On the site, then hidden, the longest hidden first.
        return dated(vendor.hiddenAt, true);
      case "verified":
        return dated(vendor.verifiedAt);
      case "removal":
        return dated(vendor.removalRequestedAt);
      case "reply":
        // Waited on longest first.
        return dated(vendor.awaitingReplyAt);
      case "owner":
        // Accounts by e-mail, then cards with only a handover link, then no owner at all.
        if (vendor.application) return [0, vendor.application.account.email];
        return [vendor.claimToken ? 1 : 2, ""];
    }
  };

  const sign = sort.direction === "asc" ? 1 : -1;
  return vendors
    .map((vendor) => ({ vendor, key: keyOf(vendor) }))
    .sort((a, b) => sign * compareKeys(a.key, b.key))
    .map(({ vendor }) => vendor);
}
