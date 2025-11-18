export type PriceInfo = {
  price: number | null;
  rawPrice?: string;
};

function collectObjects(payload: unknown): any[] {
  const queue: unknown[] = [payload];
  const visited = new Set<unknown>();
  const collected: any[] = [];

  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== "object") {
      continue;
    }
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);

    if (Array.isArray(current)) {
      for (const entry of current) {
        queue.push(entry);
      }
    } else {
      collected.push(current);
      for (const value of Object.values(current)) {
        if (value && typeof value === "object") {
          queue.push(value);
        }
      }
    }
  }

  return collected;
}

export function extractProductsFromPayload(payload: unknown): any[] {
  if (!payload) {
    return [];
  }

  const collected = collectObjects(payload);
  const products: any[] = [];

  for (const candidate of collected) {
    if (!candidate || typeof candidate !== "object") {
      continue;
    }

    if (Array.isArray(candidate)) {
      if (candidate.length && typeof candidate[0] === "object" && "name" in candidate[0]) {
        products.push(...candidate);
      }
      continue;
    }

    if ("name" in candidate && typeof (candidate as any).name === "string") {
      products.push(candidate);
    }
  }

  return products;
}

function collectPriceCandidates(value: unknown, target: Array<number | string>) {
  if (value === null || value === undefined) {
    return;
  }

  if (typeof value === "number" || typeof value === "string") {
    target.push(value);
    return;
  }

  if (typeof value === "object") {
    for (const key of Object.keys(value)) {
      collectPriceCandidates((value as Record<string, unknown>)[key], target);
    }
  }
}

export function extractPriceInfo(product: any): PriceInfo {
  const candidates: Array<number | string> = [];

  collectPriceCandidates(product.price, candidates);
  collectPriceCandidates(product.sellingPrice, candidates);
  collectPriceCandidates(product.priceRange, candidates);
  collectPriceCandidates(product.prices, candidates);
  collectPriceCandidates(product.amount, candidates);

  let numericPrice: number | null = null;
  let rawPrice: string | undefined;

  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      numericPrice = candidate;
      break;
    }

    if (typeof candidate === "string") {
      if (!rawPrice) {
        rawPrice = candidate;
      }

      const numericMatch = candidate.replace(/,/g, "").match(/\d+(\.\d+)?/);
      if (numericMatch) {
        numericPrice = Number.parseFloat(numericMatch[0]);
        break;
      }
    }
  }

  return {
    price: Number.isFinite(numericPrice ?? NaN) ? numericPrice : null,
    rawPrice,
  };
}





