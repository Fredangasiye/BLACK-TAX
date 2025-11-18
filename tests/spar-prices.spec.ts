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
const OUTPUT_FILE = path.join(OUTPUT_DIR, "spar-prices.json");

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36";

const SEARCH_PATTERNS = [
  "/loadProduct",
  "/Products?",
  "/product/details",
  "/product/search",
  "/products?catId",
];

async function ensureOutputDir() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
}

async function writeResults(results: PriceRecord[]) {
  await ensureOutputDir();
  await fs.writeFile(OUTPUT_FILE, JSON.stringify(results, null, 2), "utf8");
}

async function prepareSparSession(page: Page) {
  await page.goto("https://www.spar.co.za/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);

  const selectors = [
    'button:has-text("Accept All Cookies")',
    'button:has-text("Allow All")',
    'button:has-text("Accept")',
    "[data-testid='accept-cookies-button']",
  ];

  for (const selector of selectors) {
    const element = await page.$(selector);
    if (element) {
      await element.click().catch(() => undefined);
      break;
    }
  }

  await page.waitForTimeout(1000);
}

async function captureProductPayload(
  page: Page,
  searchTerm: string
): Promise<{ url: string; payload: unknown } | null> {
  const url = `https://www.spar.co.za/Assets/Our-Brands/In-Store/Our-Brands-Microsite/Products?catId=4&search=${encodeURIComponent(
    searchTerm
  )}`;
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
      // Ignore parsing errors.
    }
  }

  const html = await page.content();
  if (html.includes("loadProduct(")) {
    try {
      const matches = Array.from(html.matchAll(/loadProduct\((\d+)\)/g)).map((match) => match[1]);
      if (matches.length > 0) {
        for (const productId of matches.slice(0, 3)) {
          try {
            const detailResponse = await page.goto(
              `https://www.spar.co.za/Assets/Our-Brands/In-Store/Our-Brands-Microsite/Products/LoadProduct?productId=${productId}`,
              { waitUntil: "domcontentloaded" }
            );
            await page.waitForTimeout(500);
            if (detailResponse) {
              const text = await detailResponse.text();
              const jsonMatch = text.match(/\{[\s\S]*\}/);
              if (jsonMatch) {
                const payload = JSON.parse(jsonMatch[0]);
                const products = extractProductsFromPayload(payload);
                if (products.length > 0) {
                  return { url: detailResponse.url(), payload };
                }
              }
            }
          } catch {
            // Continue if individual product load fails.
          }
        }
      }
    } catch {
      // Ignore parsing errors for loadProduct extraction.
    }
  }

  return null;
}

async function extractSparPrice(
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
      document.querySelector(".item-content") ||
      document.querySelector(".product-card") ||
      document.querySelector("article");

    if (!root) {
      return null;
    }

    const name =
      root.querySelector(".modal-title")?.textContent?.trim() ??
      root.querySelector("h3")?.textContent?.trim() ??
      root.querySelector("h2")?.textContent?.trim() ??
      null;

    const priceText =
      root.querySelector(".item-itemprice")?.textContent?.trim() ??
      root.querySelector(".price")?.textContent?.trim() ??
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

test.describe("Spar price scraper", () => {
  const results: PriceRecord[] = [];

  test.beforeAll(async () => {
    await ensureOutputDir();
  });

  test("capture prices for configured grocery items", async ({ browser }) => {
    const context = await browser.newContext({
      userAgent: USER_AGENT,
    });

    const page = await context.newPage();

    await prepareSparSession(page);

    for (const item of GROCERY_ITEMS) {
      const record = await extractSparPrice(page, item.name);
      results.push({ ...record, itemId: item.id });
    }

    await page.close();
    await context.close();
  });

  test.afterAll(async () => {
    await writeResults(results);
  });
});





