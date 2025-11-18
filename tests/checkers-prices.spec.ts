import { Page, Response, test } from "@playwright/test";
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
const OUTPUT_FILE = path.join(OUTPUT_DIR, "checkers-prices.json");

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36";

const SEARCH_PATTERNS = [
  "/_next/data/",
  "/api/search",
  "/search?",
  "/product/search",
  "/graphql",
  "/api/catalog",
];

async function ensureOutputDir() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
}

async function writeResults(results: PriceRecord[]) {
  await ensureOutputDir();
  await fs.writeFile(OUTPUT_FILE, JSON.stringify(results, null, 2), "utf8");
}

async function prepareCheckersSession(page: Page) {
  await page.goto("https://www.checkers.co.za/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  const selectors = [
    'button:has-text("Accept All")',
    'button:has-text("Accept")',
    'button:has-text("Allow All")',
    '[data-testid="allow-all-cookies"]',
  ];

  for (const selector of selectors) {
    const element = await page.$(selector);
    if (element) {
      await element.click().catch(() => undefined);
      break;
    }
  }

  await page.evaluate(() => {
    try {
      const storage = window.localStorage;
      storage.setItem("storeSelection", JSON.stringify({ storeId: "1007", storeName: "Checkers Hyper Sandton" }));
      storage.setItem(
        "CHECKERS_SITE_SESSION",
        JSON.stringify({
          selectedStore: {
            id: "1007",
            name: "Checkers Hyper Sandton",
          },
        })
      );
    } catch {
      // Ignore storage errors in restricted environments.
    }
  });

  await page.waitForTimeout(1000);
}

async function captureProductPayload(
  page: Page,
  searchTerm: string
): Promise<{ url: string; payload: unknown } | null> {
  const url = `https://www.checkers.co.za/search?searchTerm=${encodeURIComponent(searchTerm)}`;
  const candidates: Response[] = [];

  const listener = (response: Response) => {
    const responseUrl = response.url();
    if (SEARCH_PATTERNS.some((pattern) => responseUrl.includes(pattern))) {
      candidates.push(response);
    }
  };

  page.on("response", listener);

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(3000);

  page.off("response", listener);

  for (const response of candidates.reverse()) {
    try {
      const contentType = response.headers()["content-type"] ?? "";
      const body = contentType.includes("json") ? await response.json() : JSON.parse(await response.text());
      const products = extractProductsFromPayload(body);
      if (products.length > 0) {
        return { url: response.url(), payload: body };
      }
    } catch (error) {
      // Ignore parsing errors for non-JSON responses.
    }
  }

  const nextData = await page.evaluate(() => (window as any).__NEXT_DATA__ ?? null);
  if (nextData) {
    const products = extractProductsFromPayload(nextData);
    if (products.length > 0) {
      return { url: "window.__NEXT_DATA__", payload: nextData };
    }
  }

  return null;
}

async function extractCheckersPrice(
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
      document.querySelector("[data-testid='product-tile']") ||
      document.querySelector("[class*='product-card']") ||
      document.querySelector("[class*='productTile']") ||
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

test.describe("Checkers price scraper", () => {
  const results: PriceRecord[] = [];

  test.beforeAll(async () => {
    await ensureOutputDir();
  });

  test("capture prices for configured grocery items", async ({ browser }) => {
    const context = await browser.newContext({
      userAgent: USER_AGENT,
    });

    const page = await context.newPage();

    await prepareCheckersSession(page);

    for (const item of GROCERY_ITEMS) {
      const record = await extractCheckersPrice(page, item.name);
      results.push({ ...record, itemId: item.id });
    }

    await page.close();
    await context.close();
  });

  test.afterAll(async () => {
    await writeResults(results);
  });
});





