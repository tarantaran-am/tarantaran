// Cache tags of the public vendor queries in queries.ts. Next.js tags every cached page with the
// tags of the data it read, so expiring a tag refreshes each page that showed that data, whatever
// page it is: a new page that calls these queries needs no extra wiring.

// Vendor counts per category (the home page).
export const VENDOR_COUNTS_TAG = "vendor-counts";
// The total number of shown vendors (the about page).
export const VENDOR_TOTAL_TAG = "vendor-total";
// The addresses of shown vendors and when each last changed (the sitemap, the list of prebuilt vendor pages).
export const VENDOR_PATHS_TAG = "vendor-paths";
// One vendor's data at one address (its page). Keyed by address, so a 404 there is refreshed too
// when a vendor appears at it.
export const vendorTag = (category: string, slug: string) => `vendor:${category}/${slug}`;
