import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import en from "../messages/en.json";
import hy from "../messages/hy.json";
import ru from "../messages/ru.json";

const MESSAGES = { en, hy, ru };

// The send queue (src/app/sw.js/outbox.js): what is done without a connection waits on the device and
// goes to /api/outbox once the connection is back, also after the tab was closed. Runs against the
// production build: the worker is off in `next dev`.
//
// /api/outbox is always answered by the test, never by the server: locally the server talks to a real
// database. Each test first proves the worker's requests are caught (`expectCaught`) before it queues
// anything real; if they were not, all that reached the server is a probe it refuses, for an
// invitation that does not exist.

test.skip(({ browserName }) => browserName !== "chromium", "service workers are driven in Chromium only");

const INVITATION = `/i/${process.env.E2E_INVITATION_SLUG ?? "e2e-offline"}`;
// A published vendor's page: CI seeds one (e2e/seed.sql). Locally: E2E_VENDOR_PATH=/en/catalog/<category>/<slug>
const VENDOR = process.env.E2E_VENDOR_PATH ?? "/en/catalog/venues/e2e-vendor";

type Sent = { id: string; type: string; payload: Record<string, unknown> };

// Catches what the worker sends. `answer` decides each reply; by default every operation is "sent".
// Playwright answers a caught request even with the network emulated off, so while `offline()` is on
// the catcher fails it, as the device's own network would.
async function catchOutbox(context: BrowserContext, answer: (body: Sent) => "sent" | "fail" = () => "sent") {
  const sent: Sent[] = [];
  const delivered: Sent[] = [];
  let disconnected = false;
  await context.route("**/api/outbox", async (route) => {
    if (disconnected) return route.abort("internetdisconnected");
    const body = route.request().postDataJSON() as Sent;
    sent.push(body);
    if (answer(body) === "fail") return route.abort("internetdisconnected");
    delivered.push(body);
    return route.fulfill({ json: { status: "sent" } });
  });
  const offline = async (value: boolean) => {
    disconnected = value;
    await context.setOffline(value);
  };
  return { sent, delivered, offline };
}

// Hands the worker a harmless operation and waits until the test, not the server, receives it.
async function expectCaught(page: Page, sent: Sent[]) {
  const probe = {
    id: crypto.randomUUID(),
    type: "rsvp",
    payload: { slug: "e2e-probe-does-not-exist", answer: { name: "Probe", attending: "no", comment: "" } },
  };
  await toWorker(page, { type: "OUTBOX_ADD", op: probe });
  await expect.poll(() => sent.some((body) => body.id === probe.id), { timeout: 10_000 }).toBe(true);
  await toWorker(page, { type: "OUTBOX_DISCARD", id: probe.id });
}

function toWorker(page: Page, message: object) {
  return page.evaluate(async (message) => {
    const registration = await navigator.serviceWorker.ready;
    await new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = resolve;
      registration.active!.postMessage(message, [channel.port2]);
    });
  }, message);
}

async function waitForOfflineCopy(page: Page) {
  await expect(page.locator('html[data-offline="saved"]')).toBeAttached({ timeout: 15_000 });
}

async function language(page: Page) {
  return (await page.evaluate(() => document.documentElement.lang)) as keyof typeof MESSAGES;
}

const isAnswer = (body: Sent) => body.type === "rsvp" && body.payload.slug !== "e2e-probe-does-not-exist";

async function openAnswerForm(page: Page) {
  const response = await page.goto(INVITATION);
  test.skip(response?.status() !== 200, `no published invitation at ${INVITATION}`);
  test.skip((await page.locator('input[name="requestId"]').count()) === 0, "the invitation takes no answers");
  await waitForOfflineCopy(page);
}

async function answer(page: Page, name: string) {
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="attending"][value="no"]').check({ force: true });
  await page.locator('form button[type="submit"]').click();
}

test("an answer given without a connection waits on the device and goes once it is back", async ({ page, context }) => {
  const { sent, delivered, offline } = await catchOutbox(context);
  await openAnswerForm(page);
  await expectCaught(page, sent);
  const rsvp = MESSAGES[await language(page)].Invitation.rsvp;

  await offline(true);
  await expect(page.getByText(rsvp.offlineQueued)).toBeVisible();
  await answer(page, "E2E Guest");
  await expect(page.getByText(rsvp.queued)).toBeVisible();

  // Still waiting after a reload without a connection: it is kept by the worker, not the page.
  await page.reload();
  await expect(page.getByText(rsvp.queued)).toBeVisible();
  expect(sent.filter(isAnswer)).toHaveLength(0);

  await offline(false);
  await expect.poll(() => delivered.filter(isAnswer).length, { timeout: 15_000 }).toBe(1);
  const [body] = delivered.filter(isAnswer);
  expect(body!.payload).toEqual({
    slug: INVITATION.slice(3),
    answer: { name: "E2E Guest", attending: "no", guests: "1", comment: "" },
  });
  await expect(page.getByText(rsvp.thanks)).toBeVisible();
});

test("a queued answer goes out after its tab is closed, under the same id when tried again", async ({
  page,
  context,
}) => {
  // The first try fails on the way: the answer must be sent again, as the same answer.
  let failures = 0;
  const { sent, delivered, offline } = await catchOutbox(context, (body) =>
    isAnswer(body) && failures++ === 0 ? "fail" : "sent",
  );
  await openAnswerForm(page);
  await expectCaught(page, sent);
  const rsvp = MESSAGES[await language(page)].Invitation.rsvp;

  await offline(true);
  await answer(page, "E2E Closed Tab");
  await expect(page.getByText(rsvp.queued)).toBeVisible();
  await page.close();
  await offline(false);

  // Any page of the site sends what waits when it opens (Chromium may also do it by itself, with
  // Background Sync); a reload is one more chance after the failed try.
  const next = await context.newPage();
  await next.goto(INVITATION);
  await expect(async () => {
    if (delivered.filter(isAnswer).length === 0) await next.reload();
    expect(delivered.filter(isAnswer)).toHaveLength(1);
  }).toPass({ timeout: 30_000, intervals: [2_000, 3_000, 5_000] });

  const tries = sent.filter(isAnswer);
  expect(tries.length).toBeGreaterThanOrEqual(2);
  expect(new Set(tries.map((body) => body.id)).size).toBe(1);
  expect(tries[0]!.payload).toMatchObject({ answer: { name: "E2E Closed Tab" } });
});

test("a request to a vendor made without a connection is checked, kept and sent later", async ({ page, context }) => {
  const { sent, delivered, offline } = await catchOutbox(context);
  const response = await page.goto(VENDOR);
  test.skip(response?.status() !== 200, `no vendor page at ${VENDOR}`);
  await waitForOfflineCopy(page);
  await expectCaught(page, sent);
  const leads = MESSAGES[await language(page)].LeadActions;

  await offline(true);
  await page.getByRole("button", { name: leads.form.open }).first().click();
  const dialog = page.getByRole("dialog");
  // Checked on the device: a name of only spaces passes the browser's own check, not the server's, and
  // is refused now rather than after the connection comes back.
  await dialog.getByLabel(leads.form.name).fill("   ");
  await dialog.locator('input[name="phone"]').fill("77 12 34 56");
  await dialog.getByRole("button", { name: leads.form.submit, exact: true }).click();
  await expect(dialog.getByText(leads.form.errors.name).first()).toBeVisible();

  await dialog.getByLabel(leads.form.name).fill("E2E Client");
  await dialog.getByRole("button", { name: leads.form.submit, exact: true }).click();
  await expect(dialog.getByText(leads.submitted.queuedTitle)).toBeVisible();
  expect(sent.filter((body) => body.type === "lead")).toHaveLength(0);

  await offline(false);
  await expect.poll(() => delivered.filter((body) => body.type === "lead").length, { timeout: 15_000 }).toBe(1);
  const [lead] = delivered.filter((body) => body.type === "lead");
  expect(lead!.payload).toMatchObject({
    locale: "en",
    values: { name: "E2E Client", phoneCountry: "AM", phone: "77 12 34 56", whatsapp: false, telegram: false },
  });
});
