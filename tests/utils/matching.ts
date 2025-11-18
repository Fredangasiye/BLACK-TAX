export type MeasurementUnit = "ml" | "g" | "count";

export function normalise(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

type Measurement = {
  unit: MeasurementUnit;
  value: number;
};

const TOKEN_SYNONYMS: Record<string, string[]> = {
  coke: ["coke", "coca", "cola"],
  cola: ["cola", "coca", "coke"],
  bananas: ["bananas", "banana"],
  banana: ["banana", "bananas"],
  apples: ["apples", "apple"],
  apple: ["apple", "apples"],
  tomatoes: ["tomatoes", "tomato"],
  tomato: ["tomato", "tomatoes"],
  potatoes: ["potatoes", "potato"],
  potato: ["potato", "potatoes"],
  onions: ["onions", "onion"],
  onion: ["onion", "onions"],
  carrots: ["carrots", "carrot"],
  carrot: ["carrot", "carrots"],
  oranges: ["oranges", "orange"],
  orange: ["orange", "oranges"],
  eggs: ["eggs", "egg"],
  dish: ["dish", "dishwash", "dishwashing", "dishwasher"],
  detergent: ["detergent", "washing", "wash"],
  laundry: ["laundry", "washing", "wash"],
  water: ["water", "aqua"],
  sparkling: ["sparkling", "sparkle"],
  still: ["still", "spring"],
  bread: ["bread", "loaf"],
  oil: ["oil", "cooking"],
  rice: ["rice", "parboiled"],
  tea: ["tea", "rooibos"],
};

function getTokenVariants(token: string): string[] {
  const variants = new Set<string>();
  variants.add(token);

  if (token.endsWith("s") && token.length > 3) {
    variants.add(token.slice(0, -1));
  }

  const synonyms = TOKEN_SYNONYMS[token];
  if (synonyms) {
    synonyms.forEach((syn) => variants.add(syn));
  }

  return Array.from(variants);
}

function normalizeUnit(raw?: string | null): MeasurementUnit | null {
  if (!raw) {
    return "count";
  }

  const unit = raw.toLowerCase();

  if (unit === "kg" || unit === "g") {
    return "g";
  }

  if (unit === "l" || unit === "ml") {
    return "ml";
  }

  if (["x", "pack", "packs", "pk", "pcs", "piece", "pieces", "count", "roll", "rolls"].includes(unit)) {
    return "count";
  }

  return null;
}

function convertToBase(value: number, rawUnit?: string | null): { unit: MeasurementUnit; value: number } | null {
  const unit = normalizeUnit(rawUnit);
  if (!unit) {
    return null;
  }

  if (unit === "g") {
    if (rawUnit?.toLowerCase() === "kg") {
      return { unit, value: value * 1000 };
    }
    return { unit, value };
  }

  if (unit === "ml") {
    if (rawUnit?.toLowerCase() === "l") {
      return { unit, value: value * 1000 };
    }
    return { unit, value };
  }

  return { unit, value };
}

function parseMeasurements(text: string): Measurement[] {
  const matches: Measurement[] = [];
  const regex = /(\d+(?:\.\d+)?)\s*(kg|g|l|ml|x|pack|packs|pk|pcs|piece|pieces|roll|rolls|count)?/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const rawValue = Number.parseFloat(match[1]);
    if (!Number.isFinite(rawValue)) {
      continue;
    }

    const converted = convertToBase(rawValue, match[2] ?? null);
    if (converted) {
      matches.push(converted);
    }
  }

  return matches;
}

export function calculateMatchScore(searchTerm: string, productName: string): number {
  const normalisedTerm = normalise(searchTerm);
  const normalisedName = normalise(productName);

  const termTokens = normalisedTerm.split(" ").filter(Boolean);
  const nameLower = productName.toLowerCase();
  let score = 0;

  if (nameLower.includes(searchTerm.toLowerCase())) {
    score += 8;
  }

  termTokens.forEach((token) => {
    const variants = getTokenVariants(token);
    const hasVariant = variants.some((variant) => nameLower.includes(variant));

    if (hasVariant) {
      score += 2;
    } else {
      score -= 1;
    }
  });

  const numericTokens = termTokens.filter((token) => /^\d+(\.\d+)?$/.test(token));
  numericTokens.forEach((numericToken) => {
    if (nameLower.includes(numericToken)) {
      score += 4;
    } else {
      score -= 4;
    }
  });

  const searchMeasurements = parseMeasurements(searchTerm.toLowerCase());
  const productMeasurements = parseMeasurements(productName.toLowerCase());

  if (searchMeasurements.length > 0) {
    searchMeasurements.forEach((searchMeasurement) => {
      const match = productMeasurements.find((candidate) => {
        if (candidate.unit !== searchMeasurement.unit) {
          return false;
        }

        if (candidate.unit === "count") {
          return candidate.value === searchMeasurement.value;
        }

        const difference = Math.abs(candidate.value - searchMeasurement.value);
        return difference <= searchMeasurement.value * 0.1;
      });

      if (match) {
        score += 6;
      } else {
        score -= 5;
      }
    });
  }

  return score;
}





