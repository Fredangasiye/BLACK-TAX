"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calculator, ShoppingCart, TrendingDown, TrendingUp, Lightbulb, RefreshCw } from "lucide-react";
import {
  STORES,
  GROCERY_ITEMS,
  BUDGET_CATEGORIES,
  WISDOM_TIPS,
  getBlackTaxRate,
  type IncomeSource,
  type BudgetCategory,
  type GroceryItem,
} from "@/lib/financial-data";

type StorePrice = {
  [storeId: string]: number;
};

type GroceryItemWithPrices = GroceryItem & {
  prices: StorePrice;
  sources: {
    [storeId: string]: string | undefined;
  };
};

type PriceApiResponse = {
  items: Array<{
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
  }>;
  supportedStores: string[];
  lastUpdated: string;
};

const formatPrice = (value: number) => `R ${value.toFixed(2)}`;

const formatLastUpdated = (iso: string | null) => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-ZA", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

export default function BlackTaxBudgetingApp() {
  // Black Tax Calculator State
  const [incomeSources, setIncomeSources] = useState<IncomeSource[]>([
    { id: "1", name: "Salary", amount: 0 },
    { id: "2", name: "Freelance Work", amount: 0 },
    { id: "3", name: "Investments", amount: 0 },
  ]);
  
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategory[]>(BUDGET_CATEGORIES);
  const [totalIncome, setTotalIncome] = useState(0);
  const [blackTax, setBlackTax] = useState(0);
  const [breakdown, setBreakdown] = useState<{ amount: number; percentage: number } | null>(null);
  const [activeTipIndex, setActiveTipIndex] = useState(0);

  // Grocery Price Comparison State
  const [groceryItems, setGroceryItems] = useState<GroceryItemWithPrices[]>(() =>
    GROCERY_ITEMS.map((item) => ({
      ...item,
      prices: STORES.reduce<Record<string, number>>((acc, store) => ({
        ...acc,
        [store.id]: 0,
      }), {}),
      sources: {},
    }))
  );
  const [lastPriceSync, setLastPriceSync] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const formattedLastUpdated = formatLastUpdated(lastPriceSync);
  const [activeCategory, setActiveCategory] = useState("All");
  const [isLoadingPrices, setIsLoadingPrices] = useState(false);

  // Calculate total income and black tax
  useEffect(() => {
    const total = incomeSources.reduce((sum, source) => sum + source.amount, 0);
    setTotalIncome(total);
    
    const rate = getBlackTaxRate(total);
    
    const tax = total * rate;
    setBlackTax(tax);
    
    if (total > 0) {
      setBreakdown({
        amount: tax,
        percentage: rate * 100
      });
    } else {
      setBreakdown(null);
    }
  }, [incomeSources]);

  // Rotate wisdom tips
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTipIndex(prev => (prev + 1) % WISDOM_TIPS.length);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  // Handle income source change
  const handleIncomeChange = (id: string, amount: number) => {
    setIncomeSources(prev => 
      prev.map(source => 
        source.id === id ? { ...source, amount } : source
      )
    );
  };

  // Handle budget category change
  const handleBudgetChange = (id: string, amount: number) => {
    setBudgetCategories(prev => 
      prev.map(category => 
        category.id === id ? { ...category, amount } : category
      )
    );
  };

  // Handle grocery price change
  const handlePriceChange = (itemId: string, storeId: string, price: number) => {
    setGroceryItems(prev => 
      prev.map(item => 
        item.id === itemId 
          ? { 
              ...item,
              prices: { ...item.prices, [storeId]: price },
              sources: {
                ...item.sources,
                [storeId]: price > 0 ? "Manual entry" : undefined,
              },
            } 
          : item
      )
    );
  };

  const fetchGroceryPrices = async () => {
    setIsLoadingPrices(true);
    setPriceError(null);

    try {
      const response = await fetch("/api/prices", { cache: "no-store" });

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const data = (await response.json()) as PriceApiResponse;

      setGroceryItems((prev) =>
        prev.map((item) => {
          const apiItem = data.items.find((entry) => entry.id === item.id);
          if (!apiItem) {
            return item;
          }

          const updatedPrices = { ...item.prices };
          const updatedSources = { ...item.sources };

          Object.entries(apiItem.prices).forEach(([storeId, price]) => {
            if (typeof price === "number" && price > 0) {
              const rounded = Number(price.toFixed(2));
              updatedPrices[storeId] = rounded;
              const sourceMeta = apiItem.metadata.sources.find((source) => source.storeId === storeId);
              if (sourceMeta) {
                const name = sourceMeta.productName?.trim();
                const raw = sourceMeta.rawPrice?.trim();
                const parts = [name, raw && raw !== name ? raw : undefined].filter(Boolean);
                updatedSources[storeId] = parts.length ? parts.join(" • ") : "Automated scrape";
              }
            }
          });

          return {
            ...item,
            prices: updatedPrices,
            sources: updatedSources,
          };
        })
      );

      setLastPriceSync(data.lastUpdated);
    } catch (error) {
      console.error("Error fetching grocery prices:", error);
      setPriceError("We couldn't refresh prices right now. Please try again shortly.");
    } finally {
      setIsLoadingPrices(false);
    }
  };

  // Get unique categories
  const categories = ["All", ...new Set(GROCERY_ITEMS.map(item => item.category))];

  // Filter items by category
  const filteredItems = activeCategory === "All" 
    ? groceryItems 
    : groceryItems.filter(item => item.category === activeCategory);

  const storeLookup = React.useMemo(() => {
    const map: Record<string, string> = {};
    STORES.forEach((store) => {
      map[store.id] = store.name;
    });
    return map;
  }, []);

  const storeAggregates = React.useMemo(() => {
    const totals: Record<string, { total: number; count: number }> = {};
    STORES.forEach((store) => {
      totals[store.id] = { total: 0, count: 0 };
    });

    groceryItems.forEach((item) => {
      STORES.forEach((store) => {
        const price = item.prices[store.id];
        if (price && price > 0) {
          totals[store.id].total += price;
          totals[store.id].count += 1;
        }
      });
    });

    const entries = Object.entries(totals).map(([storeId, value]) => ({
      storeId,
      average: value.count > 0 ? value.total / value.count : 0,
      count: value.count,
    }));

    const valid = entries.filter((entry) => entry.count > 0);

    const cheapest = valid.length
      ? valid.reduce((best, entry) => (entry.average < best.average ? entry : best))
      : null;

    const mostExpensive = valid.length
      ? valid.reduce((worst, entry) => (entry.average > worst.average ? entry : worst))
      : null;

    return { entries, cheapest, mostExpensive };
  }, [groceryItems]);

  const cheapestStoreSummary = storeAggregates.cheapest
    ? {
        name: storeLookup[storeAggregates.cheapest.storeId] ?? "N/A",
        average: storeAggregates.cheapest.average,
        count: storeAggregates.cheapest.count,
      }
    : null;

  const mostExpensiveStoreSummary = storeAggregates.mostExpensive
    ? {
        name: storeLookup[storeAggregates.mostExpensive.storeId] ?? "N/A",
        average: storeAggregates.mostExpensive.average,
        count: storeAggregates.mostExpensive.count,
      }
    : null;

  // Find min and max prices for each item
  const getItemPriceStats = (itemId: string) => {
    const item = groceryItems.find((i) => i.id === itemId);
    if (!item)
      return { min: 0, max: 0, minStore: "", maxStore: "", minProductName: undefined };

    const prices = Object.entries(item.prices)
      .filter(([, price]) => price > 0)
      .map(([storeId, price]) => ({ storeId, price }));

    if (prices.length === 0)
      return { min: 0, max: 0, minStore: "", maxStore: "", minProductName: undefined };

    const minPrice = Math.min(...prices.map((p) => p.price));
    const maxPrice = Math.max(...prices.map((p) => p.price));

    const minStore = prices.find((p) => p.price === minPrice)?.storeId || "";
    const maxStore = prices.find((p) => p.price === maxPrice)?.storeId || "";
    const minProductName = minStore ? item.sources[minStore] : undefined;

    return { min: minPrice, max: maxPrice, minStore, maxStore, minProductName };
  };

  // Calculate total budget allocation
  const totalBudget = budgetCategories.reduce((sum, category) => sum + category.amount, 0);
  const remainingIncome = totalIncome - totalBudget - blackTax;

  return (
    <div className="min-h-screen bg-black py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <header className="text-center mb-12">
          <h1 className="text-4xl font-bold text-yellow-400 mb-2">BLACK TAX</h1>
          <p className="text-gray-300 max-w-2xl mx-auto">
            Budgeting tool to manage financial obligations and compare grocery prices
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Black Tax Calculator */}
          <Card className="shadow-lg bg-gray-900 border-gray-800">
            <CardHeader className="bg-gradient-to-r from-yellow-600 to-yellow-700 text-black">
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-6 w-6" />
                Black Tax Calculator
              </CardTitle>
              <CardDescription className="text-yellow-900">
                Calculate your financial obligations based on income level
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-4 text-white">Your Income Sources</h3>
                  <div className="space-y-4">
                    {incomeSources.map((source) => (
                      <div key={source.id} className="flex items-center gap-4">
                        <Label htmlFor={`income-${source.id}`} className="w-32 text-gray-200">
                          {source.name}
                        </Label>
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">R</span>
                          <Input
                            id={`income-${source.id}`}
                            type="number"
                            value={source.amount || ""}
                            onChange={(e) => handleIncomeChange(source.id, Number(e.target.value))}
                            className="pl-8 bg-gray-800 border-gray-700 text-white"
                            min="0"
                            step="0.01"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold mb-4 text-white">Monthly Budget Allocation</h3>
                  <div className="space-y-4">
                    {budgetCategories.map((category) => (
                      <div key={category.id} className="flex items-center gap-4">
                        <div className="w-32">
                          <Label htmlFor={`budget-${category.id}`} className="text-gray-200">
                            {category.name}
                          </Label>
                          <p className="text-xs text-gray-400">{category.description}</p>
                        </div>
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">R</span>
                          <Input
                            id={`budget-${category.id}`}
                            type="number"
                            value={category.amount || ""}
                            onChange={(e) => handleBudgetChange(category.id, Number(e.target.value))}
                            className="pl-8 bg-gray-800 border-gray-700 text-white"
                            min="0"
                            step="0.01"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-800">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-gray-200">Total Monthly Income:</span>
                    <span className="font-bold text-lg text-white">R {totalIncome.toFixed(2)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-gray-200">Total Budget Allocation:</span>
                    <span className="font-bold text-lg text-white">R {totalBudget.toFixed(2)}</span>
                  </div>
                  
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-medium text-gray-200">Remaining Income:</span>
                    <span className={`font-bold text-lg ${remainingIncome >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      R {remainingIncome.toFixed(2)}
                    </span>
                  </div>
                  
                  {breakdown && (
                    <div className="bg-gray-800 rounded-lg p-4 mt-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="font-semibold text-yellow-300">Your Black Tax</h4>
                          <p className="text-sm text-yellow-200">
                            {breakdown.percentage}% of your income
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-yellow-300">
                            R {breakdown.amount.toFixed(2)}
                          </div>
                          <p className="text-sm text-yellow-200">per month</p>
                        </div>
                      </div>
                      
                      <div className="mt-4">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-gray-300">Your Income</span>
                          <span className="text-gray-300">R {(totalIncome - breakdown.amount).toFixed(2)}</span>
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-2.5">
                          <div 
                            className="bg-yellow-500 h-2.5 rounded-full" 
                            style={{ width: `${100 - breakdown.percentage}%` }}
                          ></div>
                        </div>
                        
                        <div className="flex justify-between text-sm mt-1">
                          <span className="text-gray-300">Black Tax</span>
                          <span className="text-gray-300">R {breakdown.amount.toFixed(2)}</span>
                        </div>
                        <div className="w-full bg-gray-700 rounded-full h-2.5 mt-1">
                          <div 
                            className="bg-red-500 h-2.5 rounded-full" 
                            style={{ width: `${breakdown.percentage}%` }}
                          ></div>
                        </div>
                      </div>
                      
                      <div className="mt-4 text-sm text-gray-300">
                        <p className="font-medium text-gray-200">Black Tax Rate Based on Income:</p>
                        <p>
                          {totalIncome <= 5000 && "25% - Low income bracket"}
                          {totalIncome > 5000 && totalIncome <= 15000 && "20% - Middle income bracket"}
                          {totalIncome > 15000 && totalIncome <= 30000 && "15% - Upper-middle income bracket"}
                          {totalIncome > 30000 && "10% - High income bracket"}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Wisdom Section */}
          <Card className="shadow-lg bg-gray-900 border-gray-800">
            <CardHeader className="bg-gradient-to-r from-purple-600 to-indigo-700 text-white">
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-6 w-6" />
                Wisdom for Managing Black Tax
              </CardTitle>
              <CardDescription className="text-purple-100">
                Practical tips to handle financial obligations sustainably
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="min-h-[120px] flex items-center">
                <p className="text-lg text-gray-200 italic transition-opacity duration-500">
                  &ldquo;{WISDOM_TIPS[activeTipIndex]}&rdquo;
                </p>
              </div>
              <div className="flex justify-center mt-4">
                <div className="flex space-x-2">
                  {WISDOM_TIPS.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setActiveTipIndex(index)}
                      className={`w-3 h-3 rounded-full ${
                        index === activeTipIndex ? "bg-yellow-500" : "bg-gray-700"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        {/* Grocery Price Comparison */}
        <Card className="mt-8 shadow-lg bg-gray-900 border-gray-800">
          <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-700 text-white">
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-6 w-6" />
              Grocery Price Comparison
            </CardTitle>
            <CardDescription className="text-green-100">
              Compare prices across major South African retailers
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">Top 30 Grocery Items</h3>
                  {formattedLastUpdated && (
                    <p className="text-xs text-gray-400 mt-1">
                      Last updated {formattedLastUpdated}
                    </p>
                  )}
                  {priceError && (
                    <p className="text-xs text-red-400 mt-1">{priceError}</p>
                  )}
                </div>
                <Button
                  onClick={fetchGroceryPrices}
                  disabled={isLoadingPrices}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isLoadingPrices ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Fetching Prices...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Update Prices
                    </>
                  )}
                </Button>
              </div>
              
              {/* Category Filter */}
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <Button
                    key={category}
                    variant={activeCategory === category ? "default" : "outline"}
                    size="sm"
                    onClick={() => setActiveCategory(category)}
                    className={
                      activeCategory === category 
                        ? "bg-green-600 hover:bg-green-700" 
                        : "border-gray-700 text-gray-300 hover:bg-gray-800"
                    }
                  >
                    {category}
                  </Button>
                ))}
              </div>
              
              {/* Stores Header */}
              <div className="grid grid-cols-12 gap-2 mb-2 font-semibold text-sm text-gray-300">
                <div className="col-span-5">Item</div>
                {STORES.map((store) => (
                  <div 
                    key={store.id} 
                    className={`col-span-1.4 text-center truncate ${store.color} text-white rounded py-1`}
                  >
                    {store.name}
                  </div>
                ))}
                <div className="col-span-1.4 text-center">Best</div>
              </div>
              
              {/* Items List */}
              <div className="max-h-[500px] overflow-y-auto pr-2">
                {filteredItems.map((item) => {
                  const stats = getItemPriceStats(item.id);
                  return (
                    <div 
                      key={item.id} 
                      className="grid grid-cols-12 gap-2 py-3 border-b border-gray-800 items-center"
                    >
                      <div className="col-span-5 text-sm">
                        <div className="font-medium text-white">{item.name}</div>
                        <div className="text-xs text-gray-400">{item.category}</div>
                      </div>
                      
                      {STORES.map((store) => (
                        <div key={`${item.id}-${store.id}`} className="col-span-1.4">
                          <Input
                            type="number"
                            value={item.prices[store.id] || ""}
                            onChange={(e) => 
                              handlePriceChange(item.id, store.id, Number(e.target.value))
                            }
                            className="text-xs h-8 bg-gray-800 border-gray-700 text-white"
                            min="0"
                            step="0.01"
                            placeholder="R"
                          />
                        </div>
                      ))}
                      
                      <div className="col-span-1.4 text-center">
                        {stats.min > 0 ? (
                          <div className="flex flex-col items-center">
                            <Badge variant="secondary" className="bg-green-900 text-green-200 text-xs py-1 px-2">
                              {formatPrice(stats.min)}
                            </Badge>
                            <span className="text-xs text-gray-400 mt-1">
                              {STORES.find(s => s.id === stats.minStore)?.name}
                            </span>
                            {stats.minProductName && (
                              <span className="text-[10px] text-gray-500 mt-1 max-w-[140px] truncate">
                                {stats.minProductName}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-600 text-xs">-</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              
              <div className="pt-4 border-t border-gray-800">
                <h3 className="text-lg font-semibold mb-3 text-white">Price Analysis</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingDown className="h-5 w-5 text-blue-400" />
                      <span className="font-medium text-gray-200">Cheapest Store</span>
                    </div>
                    <div className="text-2xl font-bold text-blue-300">
                      {cheapestStoreSummary ? cheapestStoreSummary.name : "No data yet"}
                    </div>
                    <p className="text-sm text-gray-400">
                      {cheapestStoreSummary
                        ? `${cheapestStoreSummary.count} item${cheapestStoreSummary.count === 1 ? "" : "s"} · Avg ${formatPrice(
                            cheapestStoreSummary.average
                          )}`
                        : "Run an update to compare stores"}
                    </p>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="h-5 w-5 text-amber-400" />
                      <span className="font-medium text-gray-200">Most Expensive</span>
                    </div>
                    <div className="text-2xl font-bold text-amber-300">
                      {mostExpensiveStoreSummary ? mostExpensiveStoreSummary.name : "No data yet"}
                    </div>
                    <p className="text-sm text-gray-400">
                      {mostExpensiveStoreSummary
                        ? `${mostExpensiveStoreSummary.count} item${mostExpensiveStoreSummary.count === 1 ? "" : "s"} · Avg ${formatPrice(
                            mostExpensiveStoreSummary.average
                          )}`
                        : "Run an update to compare stores"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <footer className="mt-12 text-center text-gray-500 text-sm">
          <p>BLACK TAX Budgeting Tool - Helping South Africans make informed financial decisions</p>
          <p className="mt-2">Note: Black tax calculations are estimates based on common financial obligations</p>
          <p className="mt-1">Grocery prices can be updated using OpenRouter with Mistral LLM integration</p>
      </footer>
      </div>
    </div>
  );
}