import { BrowserContext, Page, Response, test } from "@playwright/test";
import { randomUUID } from "crypto";
test.use({ browserName: "chromium" });
import fs from "fs/promises";
import path from "path";

import { GROCERY_ITEMS } from "../src/lib/financial-data";
import { calculateMatchScore, normalise } from "./utils/matching";
import { extractPriceInfo, extractProductsFromPayload } from "./utils/product-extraction";

type PriceRecord = {
  itemId: string;
  searchTerm: string;
  productName: string | null;
  price: number | null;
  rawPrice?: string;
};

const OUTPUT_DIR = path.resolve(process.cwd(), "outputs");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "woolworths-prices.json");

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36";
const FOOD_SECTION_URL =
  "https://www.woolworths.co.za/dept/Food/_/N-1z13sk5?gad_source=1&gad_campaignid=21985676095&gbraid=0AAAAA-WTlypb4OhdjeS-ElB9GVAtwnwHZ&gclid=CjwKCAiAt8bIBhBpEiwAzH1w6QuldS3nzj0vGT4HiszqHl9Betr7aX-iNOE_H7sImHRsVBn9lwIYlRoCBxkQAvD_BwE";

const SEARCH_PATTERNS = [
  "/api/v2/wfs/products/search",
  "/search/all?",
  "/search?",
  "/builder/v1/product",
  "/product/search",
];

const API_ENDPOINTS = [
  "https://www.woolworths.co.za/api/v3/wfs/products/search",
  "https://www.woolworths.co.za/api/v2/wfs/products/search",
];

const STORE_CODES = [
  "000000000010012300", // Sea Point
  "2001", // Cape Town default
  "2450", // Johannesburg default
];

const API_HEADERS = {
  accept: "application/json, text/plain, */*",
  "x-requested-with": "XMLHttpRequest",
  referer: "https://www.woolworths.co.za/",
};

const MAX_ITEM_ATTEMPTS = 3;

async function ensureOutputDir() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
}

async function writeResults(results: PriceRecord[]) {
  await ensureOutputDir();
  await fs.writeFile(OUTPUT_FILE, JSON.stringify(results, null, 2), "utf8");
}

async function acceptDialogIfPresent(page: Page, selectors: string[]) {
  for (const selector of selectors) {
    const element = await page.$(selector);
    if (element) {
      await element.click().catch(() => undefined);
      break;
    }
  }
}

const SEARCH_INPUT_SELECTORS = [
  '[data-testid="search-input"]',
  'input[data-testid="search-input"]',
  'input[type="search"]',
  'input[name="search"]',
];

function isPageClosedError(error: unknown) {
  if (!error) {
    return false;
  }

  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("Target page, context or browser has been closed") ||
    message.includes("Navigation failed because page was closed") ||
    message.includes("Most likely the page has been closed") ||
    message.includes("Execution context was destroyed")
  );
}

async function waitForCloudflareClearance(page: Page) {
  const start = Date.now();
  while (Date.now() - start < 20000) {
    const hasClearance = await page
      .evaluate(() => document.cookie.includes("cf_clearance="))
      .catch(() => false);
    if (hasClearance) {
      return true;
    }
    await page.waitForTimeout(500);
  }
  console.warn("Cloudflare clearance cookie not detected within 20 seconds");
  return false;
}

async function waitForSearchInput(page: Page, timeout = 15000) {
  for (const selector of SEARCH_INPUT_SELECTORS) {
    try {
      const handle = await page.waitForSelector(selector, { timeout });
      if (handle) {
        return handle;
      }
    } catch {
      // try next selector
    }
  }
  return null;
}

async function createBootstrappedPage(context: BrowserContext) {
  const page = await context.newPage();
  await bootstrapWoolworthsSession(page);
  return page;
}

async function bootstrapWoolworthsSession(page: Page) {
  await page.goto("https://www.woolworths.co.za/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);
  await waitForCloudflareClearance(page).catch(() => undefined);

  await acceptDialogIfPresent(page, [
    'button:has-text("Accept All")',
    'button:has-text("Accept all")',
    'button:has-text("Got it")',
    '[data-testid="accept-cookies-button"]',
    'a.cookie-banner-accept',
    '.cookie-banner-accept',
  ]);
  console.log("Cookie banner handled");

  await page.waitForTimeout(1000);

  await page.evaluate(() => {
    try {
      const storePayload = {
        id: "000000000010012300",
        storeCode: "000000000010012300",
        storeName: "Sea Point",
        name: "Sea Point",
        region: "Cape Town",
        lat: "-33.9066",
        lng: "18.3997",
        clickAndCollect: true,
      };

      const value = JSON.stringify(storePayload);

      window.localStorage.setItem("selectedStore", value);
      window.localStorage.setItem("storeDetails", value);
      window.localStorage.setItem(
        "pickupSelectedStore",
        JSON.stringify({
          ...storePayload,
          fulfillmentType: "PICKUP",
        })
      );
      window.localStorage.setItem("currentShopperRegion", "Cape Town");

      const expiry = new Date(Date.now() + 1000 * 60 * 60 * 12).toUTCString();
      const longExpiry = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toUTCString();
      const domain = ".woolworths.co.za";

      document.cookie = `storeId=${storePayload.storeCode}; domain=${domain}; path=/; expires=${longExpiry}; SameSite=Lax`;
      document.cookie = `cookieconsent_status=dismiss; domain=${domain}; path=/; expires=${longExpiry}; SameSite=Lax`;
      document.cookie = `vicinity_id=${storePayload.storeCode}__${Date.now()}; domain=${domain}; path=/; expires=${expiry}; SameSite=Lax`;
      document.cookie = `vic_loc_error=; domain=${domain}; path=/; expires=${new Date(0).toUTCString()}; SameSite=Lax`;
    } catch {
      // ignore storage errors
    }
  });
  const cookieSnapshot = await page.evaluate(() => document.cookie);
  console.log("Cookies after store bootstrap:", cookieSnapshot);

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  await page.goto(FOOD_SECTION_URL, { waitUntil: "domcontentloaded" });
  await waitForCloudflareClearance(page).catch(() => undefined);
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await waitForSearchInput(page).catch(() => undefined);
  await page.waitForTimeout(2000);
}

async function captureProductPayload(
  page: Page,
  searchTerm: string,
  attempt = 0
): Promise<{ url: string; payload: unknown } | null> {
  const url = `https://www.woolworths.co.za/search/all?q=${encodeURIComponent(searchTerm)}:${encodeURIComponent(
    "storeAvailabilityFacet:available"
  )}:storeCodes:"000000000010012300"`;
  const candidates: Response[] = [];

  const tryDirectApi = async () => {
    for (const endpoint of API_ENDPOINTS) {
      for (const storeCode of STORE_CODES) {
        const apiUrl = new URL(endpoint);
        apiUrl.searchParams.set("query", searchTerm);
        apiUrl.searchParams.set("storeCode", storeCode);
        apiUrl.searchParams.set("lang", "en");
        apiUrl.searchParams.set("curr", "ZAR");
        apiUrl.searchParams.set("pageSize", "12");
        apiUrl.searchParams.set("page", "0");
        apiUrl.searchParams.set("channel", "web");

        try {
          const response = await page.request.get(apiUrl.toString(), {
            headers: {
              ...API_HEADERS,
              "user-agent": USER_AGENT,
            },
          });

          if (!response.ok()) {
            continue;
          }

          const text = await response.text();

          if (!text || text.trim().startsWith("<")) {
            continue;
          }

          const payload = JSON.parse(text);
          const products = extractProductsFromPayload(payload);

          if (products.length > 0) {
            return { url: apiUrl.toString(), payload };
          }
        } catch (error) {
          // Ignore JSON parsing errors or request issues and try the next combination.
        }
      }
    }

    return null;
  };

  const directApi = await tryDirectApi();
  if (directApi) {
    return directApi;
  }

  const collectResponses = async (navigate: () => Promise<void>) => {
    const listener = (response: Response) => {
      const responseUrl = response.url();
      if (SEARCH_PATTERNS.some((pattern) => responseUrl.includes(pattern))) {
        candidates.push(response);
      }
    };

    page.on("response", listener);

    try {
      await navigate();

      if (page.isClosed()) {
        return;
      }

      await page.waitForLoadState("networkidle").catch(() => undefined);

      if (page.isClosed()) {
        return;
      }

      try {
        await page.waitForTimeout(2500);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.includes("Target page, context or browser has been closed")) {
          throw error;
        }
      }
    } finally {
      try {
        page.off("response", listener);
      } catch {
        // page/context might already be closed; ignore
      }
    }
  };

  await collectResponses(async () => {
    await page.goto(url, { waitUntil: "domcontentloaded" });
  });

  if (page.isClosed()) {
    return null;
  }

  const pageContent = await page.content();
  const onNotFoundPage = pageContent.includes("Oh no! That page can’t be found");

  if (page.url().includes("/400") && attempt === 0) {
    await bootstrapWoolworthsSession(page);
    return captureProductPayload(page, searchTerm, attempt + 1);
  }

  if (onNotFoundPage || candidates.length === 0) {
    const searchInput =
      (await waitForSearchInput(page)) ??
      (await page.$('input[type="search"]')) ??
      (await page.$('input[name="search"]')) ??
      (await page.$('[data-testid="search-input"]'));

    if (searchInput) {
      await searchInput.fill("");
      await searchInput.type(searchTerm, { delay: 35 }).catch(() => undefined);

      const waitForConstructor = page
        .waitForResponse(
          (response) =>
            response
              .url()
              .includes("https://ac.cnstrc.com/search") && response.request().method() === "GET",
          { timeout: 15000 }
        )
        .catch(() => null);

      await searchInput.press("Enter").catch(() => undefined);

      await collectResponses(async () => {
        await page.waitForLoadState("domcontentloaded").catch(() => undefined);
        await waitForConstructor;
        await page.waitForLoadState("networkidle").catch(() => undefined);
        await page.waitForTimeout(1500);
      });
    } else {
      await collectResponses(async () => {
        await page.goto("https://www.woolworths.co.za/", { waitUntil: "domcontentloaded" });
        const homeSearch =
          (await page.$('input[type="search"]')) ??
          (await page.$('input[name="search"]')) ??
          (await page.$('[data-testid="search-input"]'));
        if (homeSearch) {
          await homeSearch.fill(searchTerm);
          await homeSearch.press("Enter");
        }
      });
    }
  }

  for (const response of candidates.reverse()) {
    try {
      const contentType = response.headers()["content-type"] ?? "";
      const body = contentType.includes("json") ? await response.json() : JSON.parse(await response.text());
      const products = extractProductsFromPayload(body);
      if (products.length > 0) {
        return { url: response.url(), payload: body };
      }
    } catch (error) {
      // Ignore parsing errors and move on to the next response.
    }
  }

  if (page.isClosed()) {
    return null;
  }

  const state = await page.evaluate(() => (window as any).__INITIAL_STATE__ ?? null);
  if (state) {
    const products = extractProductsFromPayload(state);
    if (products.length > 0) {
      return { url: "window.__INITIAL_STATE__", payload: state };
    }
  }

  return null;
}

async function extractWoolworthsPrice(
  page: Page,
  searchTerm: string
): Promise<PriceRecord> {
  const capture = await captureProductPayload(page, searchTerm);

  if (capture) {
    const products = extractProductsFromPayload(capture.payload).filter(
      (product) => product && typeof product === "object" && typeof (product as any).name === "string"
    );

    if (products.length > 0) {
      const scored = products
        .map((product) => ({
          product,
          score: calculateMatchScore(searchTerm, (product as any).name as string),
        }))
        .sort((a, b) => b.score - a.score);

      const bestMatch = scored.length ? scored[0].product : products[0];
      const info = extractPriceInfo(bestMatch);
      const productName =
        typeof (bestMatch as any).displayName === "string"
          ? (bestMatch as any).displayName
          : (bestMatch as any).name ?? null;

      return {
        itemId: "",
        searchTerm,
        productName: typeof productName === "string" ? productName : null,
        price: info.price,
        rawPrice: info.rawPrice ?? undefined,
      };
    }
  }

  const fallback = await page.evaluate(() => {
    const root =
      document.querySelector("[data-component='product-tile']") ||
      document.querySelector("[data-component='product-card']") ||
      document.querySelector("[class*='product']") ||
      document.querySelector("article");

    if (!root) {
      return null;
    }

    const name =
      root.querySelector("h3")?.textContent?.trim() ??
      root.querySelector("h2")?.textContent?.trim() ??
      root.querySelector("a")?.textContent?.trim() ??
      null;

    const priceText =
      root.querySelector("[class*='price']")?.textContent?.trim() ??
      root.querySelector("span")?.textContent?.trim() ??
      null;

    return { name, priceText };
  });

  if (fallback) {
    let numericPrice: number | null = null;
    if (typeof fallback.priceText === "string") {
      const match = fallback.priceText.replace(/,/g, "").match(/\d+(\.\d+)?/);
      if (match) {
        numericPrice = Number.parseFloat(match[0]);
      }
    }

    return {
      itemId: "",
      searchTerm,
      productName: typeof fallback.name === "string" ? fallback.name : null,
      price: Number.isFinite(numericPrice ?? NaN) ? numericPrice : null,
      rawPrice: fallback.priceText ?? undefined,
    };
  }

  return {
    itemId: "",
    searchTerm,
    productName: null,
    price: null,
  };
}

test.describe("Woolworths price scraper", () => {
  const results: PriceRecord[] = [];

  test.beforeAll(async () => {
    await ensureOutputDir();
  });

  test("capture prices for configured grocery items", async ({ browser }) => {
    const context = await browser.newContext({
      userAgent: USER_AGENT,
    });

    await context.addInitScript(() => {
      try {
        window.localStorage.setItem(
          "selectedStore",
          JSON.stringify({
            storeId: "000000000010012300",
            storeName: "Sea Point",
            region: "Cape Town",
          })
        );
        window.localStorage.setItem("currentShopperRegion", "Cape Town");
      } catch {
        // ignore storage errors
      }
    });

    const now = Date.now();
    const longExpirySeconds = Math.floor((now + 30 * 24 * 60 * 60 * 1000) / 1000);
    const shortExpirySeconds = Math.floor((now + 12 * 60 * 60 * 1000) / 1000);
    const vicinityId = `${randomUUID()}__${shortExpirySeconds * 1000}`;

    await context.addCookies([
      {
        name: "storeId",
        value: "000000000010012300",
        domain: ".woolworths.co.za",
        path: "/",
        expires: longExpirySeconds,
        httpOnly: false,
        secure: true,
        sameSite: "Lax",
      },
      {
        name: "cookieconsent_status",
        value: "dismiss",
        domain: ".woolworths.co.za",
        path: "/",
        expires: longExpirySeconds,
        httpOnly: false,
        secure: true,
        sameSite: "Lax",
      },
      {
        name: "vicinity_id",
        value: vicinityId,
        domain: ".woolworths.co.za",
        path: "/",
        expires: shortExpirySeconds,
        httpOnly: false,
        secure: true,
        sameSite: "Lax",
      },
      {
        name: "vic_loc_error",
        value: `www.woolworths.co.za_disabled__${shortExpirySeconds * 1000}`,
        domain: ".woolworths.co.za",
        path: "/",
        expires: shortExpirySeconds,
        httpOnly: false,
        secure: true,
        sameSite: "Lax",
      },
    ]);

    let page = await createBootstrappedPage(context);

    for (const item of GROCERY_ITEMS) {
      let record: PriceRecord | null = null;
      let attempt = 0;

      while (attempt < MAX_ITEM_ATTEMPTS && !record) {
        try {
          if (page.isClosed()) {
            page = await createBootstrappedPage(context);
          }

          const scraped = await extractWoolworthsPrice(page, item.name);
          record = { ...scraped, itemId: item.id };
        } catch (error) {
          attempt += 1;
          const message = error instanceof Error ? error.message : String(error);
          console.warn(`Woolworths scrape attempt ${attempt} failed for "${item.name}": ${message}`);

          if (isPageClosedError(error)) {
            try {
              if (!page.isClosed()) {
                await page.close();
              }
            } catch {
              // ignore close failures
            }
            page = await createBootstrappedPage(context);
            continue;
          }

          if (attempt >= MAX_ITEM_ATTEMPTS) {
            record = {
              itemId: item.id,
              searchTerm: item.name,
              productName: null,
              price: null,
            };
            break;
          }

          await page.waitForTimeout(1000).catch(() => undefined);
        }
      }

      if (!record) {
        record = {
          itemId: item.id,
          searchTerm: item.name,
          productName: null,
          price: null,
        };
      }

      results.push(record);
    }

    if (!page.isClosed()) {
      await page.close();
    }
    await context.close();
  });

  test.afterAll(async () => {
    await writeResults(results);
  });
});

