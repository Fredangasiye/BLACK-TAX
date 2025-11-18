import { Page, test } from "@playwright/test";
test.use({ browserName: "chromium" });
import fs from "fs/promises";
import path from "path";

import { GROCERY_ITEMS } from "../src/lib/financial-data";
import { calculateMatchScore, normalise } from "./utils/matching";

type PriceRecord = {
  itemId: string;
  searchTerm: string;
  productName: string | null;
  price: number | null;
  rawPrice?: string;
};

type ShopritePrice = {
  value?: number;
  formattedValue?: string;
};

type ShopriteProduct = {
  code?: string;
  name?: string;
  price?: ShopritePrice;
};

type ShopritePayloadEntry = {
  product?: ShopriteProduct;
};

const SHOPRITE_SEARCH_ENDPOINTS = [
  "/shopriteonline/v2/shopriteZA/products/search",
  "/shopriteonlinewebservices/v2/shopriteZA/products/search",
  "/search/autocomplete",
  "/populateProductsWithHeavyAttributes",
];
const SHOPRITE_BASE_URL = "https://www.shoprite.co.za";

const OUTPUT_DIR = path.resolve(process.cwd(), "outputs");
const OUTPUT_FILE = path.join(OUTPUT_DIR, "shoprite-prices.json");

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36";

function isShopriteProduct(value: unknown): value is ShopriteProduct {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as ShopriteProduct;
  return typeof candidate.name === "string" || typeof candidate.code === "string";
}

function getProductsFromPayload(payload: unknown): ShopriteProduct[] {
  if (!payload) {
    return [];
  }

  if (Array.isArray(payload)) {
    return payload
      .map((entry) => {
        if (!entry || typeof entry !== "object") {
          return null;
        }

        const record = entry as ShopritePayloadEntry | ShopriteProduct;
        const candidate = "product" in record ? (record as ShopritePayloadEntry).product ?? null : (record as ShopriteProduct);

        return isShopriteProduct(candidate) ? candidate : null;
      })
      .filter((item): item is ShopriteProduct => item !== null);
  }

  if (typeof payload === "object") {
    const products = (payload as { products?: unknown }).products;
    if (Array.isArray(products)) {
      return products.filter((item): item is ShopriteProduct => isShopriteProduct(item));
    }
  }

  return [];
}

async function ensureOutputDir() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
}

async function writeResults(results: PriceRecord[]) {
  await ensureOutputDir();
  await fs.writeFile(OUTPUT_FILE, JSON.stringify(results, null, 2), "utf8");
}

async function extractShopritePrice(
  page: Page,
  searchTerm: string
): Promise<PriceRecord> {
  const url = `${SHOPRITE_BASE_URL}/search/all?q=${encodeURIComponent(searchTerm)}`;

  const logRelevantResponses = (response: import("@playwright/test").APIResponse | import("@playwright/test").Response) => {
    const responseUrl = response.url();
    if (SHOPRITE_SEARCH_ENDPOINTS.some((endpoint) => responseUrl.includes(endpoint))) {
      console.log(`[${response.status()}] ${responseUrl}`);
    }
  };

  page.on("response", logRelevantResponses);

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForSelector(".productListJSON", { timeout: 60000 }).catch(() => undefined);

  const heavyAttributes = await page.evaluate(async () => {
    const nodes = Array.from(document.querySelectorAll(".productListJSON"));
    if (!nodes.length) {
      return null;
    }

    const merged: unknown[] = [];

    for (const node of nodes) {
      const textContent = node.textContent;
      if (!textContent) {
        continue;
      }

      try {
        const parsed = JSON.parse(textContent);
        if (Array.isArray(parsed)) {
          merged.push(...parsed);
        }
      } catch (error) {
        console.warn("Failed to parse productListJSON entry", error);
      }
    }

    if (!merged.length) {
      return null;
    }

    try {
      const response = await fetch("/populateProductsWithHeavyAttributes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-requested-with": "XMLHttpRequest",
        },
        credentials: "include",
        body: JSON.stringify(merged),
      });

      const body = await response.text();

      return {
        status: response.status,
        body,
      };
    } catch (error) {
      console.warn("Failed to fetch heavy attributes", error);
      return null;
    }
  });

  page.off("response", logRelevantResponses);
  let payload: unknown = null;

  if (heavyAttributes?.body) {
    try {
      payload = JSON.parse(heavyAttributes.body);
    } catch (error) {
      console.warn("Failed to parse heavy attributes payload", error);
    }
  }

  const products = getProductsFromPayload(payload);

  if (!products.length) {
    // fallback: attempt to read visible prices directly from DOM
    const fallbackProduct = await page.evaluate(() => {
      const card = document.querySelector("[data-product-code]")?.closest(".item-product");
      if (!card) {
        return null;
      }

      const name =
        card.querySelector(".item-product__name, .item-product__details-title, h3, h4")?.textContent?.trim() ?? null;
      const priceText =
        card.querySelector(".special-price, .item-product__price, .item-product__content-price, .price")?.textContent?.trim() ??
        null;

      return {
        name,
        priceText,
      };
    });

    if (fallbackProduct) {
      const { name, priceText } = fallbackProduct;
      let numericPrice: number | null = null;

      if (typeof priceText === "string") {
        const match = priceText.replace(/,/g, "").match(/\d+(\.\d+)?/);
        if (match) {
          numericPrice = Number.parseFloat(match[0]);
        }
      }

      return {
        itemId: "",
        searchTerm,
        productName: typeof name === "string" ? name : null,
        price: Number.isFinite(numericPrice) ? numericPrice : null,
        rawPrice: priceText ?? undefined,
      };
    }
  }

  if (products.length === 0) {
    return {
      itemId: "",
      searchTerm,
      productName: null,
      price: null,
    };
  }

  const scoredProducts = products
    .map((product) => {
      const name = product.name;
      if (typeof name !== "string" || !name.trim()) {
        return { product, score: Number.NEGATIVE_INFINITY };
      }

      const score = calculateMatchScore(searchTerm, name);
      return { product, score };
    })
    .sort((a, b) => b.score - a.score);

  const bestMatch = scoredProducts.length && Number.isFinite(scoredProducts[0]?.score)
    ? scoredProducts[0].product
    : products[0];

  const name: unknown = bestMatch?.name ?? null;
  const price = bestMatch?.price;
  const value = price?.value ?? price?.formattedValue ?? null;

  let numericPrice: number | null = null;
  let rawPrice: string | undefined;

  if (typeof value === "number") {
    numericPrice = value;
    rawPrice = value.toString();
  } else if (typeof value === "string") {
    const match = value.replace(/,/g, "").match(/\d+(\.\d+)?/);
    if (match) {
      numericPrice = Number.parseFloat(match[0]);
    }
    rawPrice = value;
  }

  return {
    itemId: "",
    searchTerm,
    productName: typeof name === "string" ? name : null,
    price: Number.isFinite(numericPrice) ? numericPrice : null,
    rawPrice,
  };
}

test.describe("Shoprite price scraper", () => {
  const results: PriceRecord[] = [];

  test.beforeAll(async () => {
    await ensureOutputDir();
  });

  test("capture prices for configured grocery items", async ({ browser }) => {
    const context = await browser.newContext({
      userAgent: USER_AGENT,
    });

    await context.addCookies([
      {
        name: "shopriteZA-preferredStore",
        value: "1894",
        domain: ".shoprite.co.za",
        path: "/",
        secure: true,
        httpOnly: false,
        sameSite: "None",
      },
      {
        name: "cookie-notification",
        value: "NOT_ACCEPTED",
        domain: ".shoprite.co.za",
        path: "/",
        secure: true,
        httpOnly: false,
        sameSite: "Lax",
      },
      {
        name: "anonymous-consents",
        value: encodeURIComponent("[]"),
        domain: ".shoprite.co.za",
        path: "/",
        secure: true,
        httpOnly: false,
        sameSite: "None",
      },
    ]);

    const page = await context.newPage();

    await page.setExtraHTTPHeaders({
      "accept-language": "en-US,en;q=0.9",
      accept: "application/json, text/plain, */*",
      "x-requested-with": "XMLHttpRequest",
    });

    for (const item of GROCERY_ITEMS) {
      const record = await extractShopritePrice(page, item.name);
      results.push({ ...record, itemId: item.id });
    }

    await page.close();
    await context.close();
  });

  test.afterAll(async () => {
    await writeResults(results);
  });
});

