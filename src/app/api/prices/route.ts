import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { GROCERY_ITEMS, STORES } from "@/lib/financial-data";

const SHOPRITE_STORE_ID = "1";
const PICK_N_PAY_STORE_ID = "2";
const WOOLWORTHS_STORE_ID = "3";
const CHECKERS_STORE_ID = "4";
const SPAR_STORE_ID = "5";

const PICK_N_PAY_SEARCH_ENDPOINT = "https://www.pnp.co.za/pnphybris/v2/pnp-spa/products/search";

const OUTPUT_PATHS: Record<string, string> = {
  [SHOPRITE_STORE_ID]: path.join(process.cwd(), "outputs", "shoprite-prices.json"),
  [WOOLWORTHS_STORE_ID]: path.join(process.cwd(), "outputs", "woolworths-prices.json"),
  [CHECKERS_STORE_ID]: path.join(process.cwd(), "outputs", "checkers-prices.json"),
  [SPAR_STORE_ID]: path.join(process.cwd(), "outputs", "spar-prices.json"),
};

type PicknPaySearchResponse = {
  products?: Array<{
    code?: string;
    name?: string;
    price?: {
      value?: number;
    };
  }>;
};

type LocalPriceRecord = {
  itemId: string;
  searchTerm: string;
  productName: string | null;
  price: number | null;
  rawPrice?: string | null;
};

const picknPayHeaders = {
  "content-type": "application/json",
  "user-agent": "BlackTaxBudgetingTool/1.0 (+https://github.com/Fredangasiye/BLACK-TAX)",
};

const localDataCache = new Map<string, { loadedAt: number; data: LocalPriceRecord[] }>();

function normaliseLocalRecord(entry: unknown): LocalPriceRecord | null {
  if (!entry || typeof entry !== "object") {
    return null;
  }

  const record = entry as Partial<LocalPriceRecord>;

  if (typeof record.itemId !== "string") {
    return null;
  }

  return {
    itemId: record.itemId,
    searchTerm: typeof record.searchTerm === "string" ? record.searchTerm : "",
    productName: typeof record.productName === "string" ? record.productName : null,
    price: typeof record.price === "number" ? record.price : null,
    rawPrice: typeof record.rawPrice === "string" ? record.rawPrice : undefined,
  };
}

async function readLocalPriceData(filePath: string): Promise<LocalPriceRecord[]> {
  const cached = localDataCache.get(filePath);
  if (cached && Date.now() - cached.loadedAt < 5 * 60 * 1000) {
    return cached.data;
  }

  let records: LocalPriceRecord[] = [];

  try {
    const buffer = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(buffer) as unknown;

    if (Array.isArray(parsed)) {
      records = parsed
        .map((entry) => normaliseLocalRecord(entry))
        .filter((entry): entry is LocalPriceRecord => entry !== null);
    } else {
      console.warn(`Local price data at ${filePath} is not an array`);
    }
  } catch (error) {
    console.warn(`Unable to read price data from ${filePath}`, error);
  }

  localDataCache.set(filePath, { data: records, loadedAt: Date.now() });
  return records;
}

function createPriceMap(records: LocalPriceRecord[]): Map<string, LocalPriceRecord> {
  const map = new Map<string, LocalPriceRecord>();
  records.forEach((record) => {
    map.set(record.itemId, record);
  });
  return map;
}

async function fetchPicknPayPrice(query: string): Promise<{ price: number | null; productName?: string } | null> {
  const url = new URL(PICK_N_PAY_SEARCH_ENDPOINT);
  url.searchParams.set("fields", "products(code,name,price(FULL))");
  url.searchParams.set("query", query);
  url.searchParams.set("pageSize", "1");
  url.searchParams.set("storeCode", "WC21");
  url.searchParams.set("lang", "en");
  url.searchParams.set("curr", "ZAR");

  try {
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: picknPayHeaders,
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("Pick n Pay search failed", response.statusText);
      return null;
    }

    const data = (await response.json()) as PicknPaySearchResponse;
    const [product] = data.products ?? [];

    if (!product || typeof product.price?.value !== "number") {
      return null;
    }

    return {
      price: product.price.value,
      productName: product.name,
    };
  } catch (error) {
    console.error("Pick n Pay search error", error);
    return null;
  }
}

const CHUNK_SIZE = 5;

export async function GET() {
  const [shopriteData, woolworthsData, checkersData, sparData] = await Promise.all([
    readLocalPriceData(OUTPUT_PATHS[SHOPRITE_STORE_ID]),
    readLocalPriceData(OUTPUT_PATHS[WOOLWORTHS_STORE_ID]),
    readLocalPriceData(OUTPUT_PATHS[CHECKERS_STORE_ID]),
    readLocalPriceData(OUTPUT_PATHS[SPAR_STORE_ID]),
  ]);

  const localMaps = new Map<string, Map<string, LocalPriceRecord>>([
    [SHOPRITE_STORE_ID, createPriceMap(shopriteData)],
    [WOOLWORTHS_STORE_ID, createPriceMap(woolworthsData)],
    [CHECKERS_STORE_ID, createPriceMap(checkersData)],
    [SPAR_STORE_ID, createPriceMap(sparData)],
  ]);

  const itemsWithPrices: Array<{
    id: string;
    name: string;
    prices: Record<string, number>;
    metadata: {
      sources: Array<{
        storeId: string;
        productName?: string | null;
        rawPrice?: string | null;
      }>;
    };
  }> = [];

  for (let i = 0; i < GROCERY_ITEMS.length; i += CHUNK_SIZE) {
    const batch = GROCERY_ITEMS.slice(i, i + CHUNK_SIZE);

    const batchResults = await Promise.all(
      batch.map(async (item) => {
        const picknPay = await fetchPicknPayPrice(item.name);

        const prices: Record<string, number> = {};
        const sources: Array<{ storeId: string; productName?: string | null; rawPrice?: string | null }> = [];

        prices[PICK_N_PAY_STORE_ID] = picknPay?.price ?? 0;

        if (picknPay?.productName) {
          sources.push({
            storeId: PICK_N_PAY_STORE_ID,
            productName: picknPay.productName,
          });
        }

        for (const [storeId, map] of localMaps.entries()) {
          const record = map.get(item.id);
          const price =
            typeof record?.price === "number" && Number.isFinite(record.price) ? record.price : prices[storeId] ?? 0;

          prices[storeId] = price;

          if (record?.productName || record?.rawPrice) {
            sources.push({
              storeId,
              productName: record.productName ?? undefined,
              rawPrice: record.rawPrice ?? undefined,
            });
          }
        }

        // Ensure every known store id is represented, even if we have no data.
        [SHOPRITE_STORE_ID, WOOLWORTHS_STORE_ID, CHECKERS_STORE_ID, SPAR_STORE_ID].forEach((storeId) => {
          if (!(storeId in prices)) {
            prices[storeId] = 0;
          }
        });

        return {
          id: item.id,
          name: item.name,
          prices,
          metadata: {
            sources,
          },
        };
      })
    );

    itemsWithPrices.push(...batchResults);
  }

  return NextResponse.json({
    items: itemsWithPrices,
    supportedStores: STORES.map((store) => store.id),
    lastUpdated: new Date().toISOString(),
  });
}

