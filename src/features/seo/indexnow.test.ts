import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INDEXNOW_KEY, submitToIndexNow } from "./indexnow";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("IndexNow key", () => {
  it("is served from public/ under its own name", () => {
    expect(readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8")).toBe(INDEXNOW_KEY);
  });
});

describe("submitToIndexNow", () => {
  const urls = ["https://www.example.am/ru/catalog/venues/a", "https://www.example.am/en/catalog/venues/a"];

  it("sends the addresses with their host and the key", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 202 }));
    await submitToIndexNow(urls);
    const [endpoint, init] = fetchMock.mock.calls[0]!;
    expect(endpoint).toBe("https://yandex.com/indexnow");
    expect(JSON.parse(init!.body as string)).toEqual({ host: "www.example.am", key: INDEXNOW_KEY, urlList: urls });
  });

  it("sends nothing when there are no addresses", async () => {
    const fetchMock = stubFetch(new Response());
    await submitToIndexNow([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws when the request is refused", async () => {
    stubFetch(new Response("Invalid key", { status: 403 }));
    await expect(submitToIndexNow(urls)).rejects.toThrow("403 Invalid key");
  });
});
