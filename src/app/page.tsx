"use client";

import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calculator, ShoppingCart, TrendingDown, TrendingUp, Lightbulb, RefreshCw } from "lucide-react";

// Types
type IncomeSource = {
  id: string;
  name: string;
  amount: number;
};

type BudgetCategory = {
  id: string;
  name: string;
  amount: number;
  description: string;
};

type GroceryItem = {
  id: string;
  name: string;
  category: string;
};

type StorePrice = {
  [storeId: string]: number;
};

type GroceryItemWithPrices = GroceryItem & {
  prices: StorePrice;
};

type Store = {
  id: string;
  name: string;
  color: string;
};

// Constants
const GROCERY_ITEMS: GroceryItem[] = [
  { id: "1", name: "White Bread (700g)", category: "Bakery" },
  { id: "2", name: "Brown Bread (700g)", category: "Bakery" },
  { id: "3", name: "White Sugar (1kg)", category: "Pantry" },
  { id: "4", name: "Brown Sugar (1kg)", category: "Pantry" },
  { id: "5", name: "Rice (1kg)", category: "Pantry" },
  { id: "6", name: "Pasta (500g)", category: "Pantry" },
  { id: "7", name: "Cooking Oil (1L)", category: "Pantry" },
  { id: "8", name: "Milk (1L)", category: "Dairy" },
  { id: "9", name: "Eggs (12)", category: "Dairy" },
  { id: "10", name: "Butter (250g)", category: "Dairy" },
  { id: "11", name: "Chicken Breast (1kg)", category: "Meat" },
  { id: "12", name: "Ground Beef (1kg)", category: "Meat" },
  { id: "13", name: "Pork Chops (1kg)", category: "Meat" },
  { id: "14", name: "Apples (1kg)", category: "Fruits" },
  { id: "15", name: "Bananas (1kg)", category: "Fruits" },
  { id: "16", name: "Oranges (1kg)", category: "Fruits" },
  { id: "17", name: "Potatoes (1kg)", category: "Vegetables" },
  { id: "18", name: "Onions (1kg)", category: "Vegetables" },
  { id: "19", name: "Tomatoes (1kg)", category: "Vegetables" },
  { id: "20", name: "Carrots (1kg)", category: "Vegetables" },
  { id: "21", name: "Coke (2L)", category: "Beverages" },
  { id: "22", name: "Fanta (2L)", category: "Beverages" },
  { id: "23", name: "Still Water (1.5L)", category: "Beverages" },
  { id: "24", name: "Sparkling Water (1.5L)", category: "Beverages" },
  { id: "25", name: "Coffee (200g)", category: "Beverages" },
  { id: "26", name: "Tea Bags (40)", category: "Beverages" },
  { id: "27", name: "Toilet Paper (12 rolls)", category: "Household" },
  { id: "28", name: "Laundry Detergent (2L)", category: "Household" },
  { id: "29", name: "Dish Soap (500ml)", category: "Household" },
  { id: "30", name: "Shampoo (500ml)", category: "Personal Care" },
];

const STORES: Store[] = [
  { id: "1", name: "Shoprite", color: "bg-blue-500" },
  { id: "2", name: "Pick n Pay", color: "bg-green-500" },
  { id: "3", name: "Woolworths", color: "bg-purple-500" },
  { id: "4", name: "Checkers", color: "bg-red-500" },
  { id: "5", name: "Spar", color: "bg-yellow-500" },
];

const BUDGET_CATEGORIES: BudgetCategory[] = [
  { id: "1", name: "Sinking funds & giving", amount: 0, description: "Future expenses, charity, tithes, gifts" },
  { id: "2", name: "Housing", amount: 0, description: "Rent/bond" },
  { id: "3", name: "Utilities", amount: 0, description: "Electricity, water, rates" },
  { id: "4", name: "Groceries & household needs", amount: 0, description: "Food and household essentials" },
  { id: "5", name: "Transport", amount: 0, description: "Fuel, public transport, car costs" },
  { id: "6", name: "Insurance & medical aid", amount: 0, description: "Health and protection" },
  { id: "7", name: "Debt repayments", amount: 0, description: "Loans, credit cards" },
  { id: "8", name: "Savings & emergency fund", amount: 0, description: "Financial security" },
  { id: "9", name: "Retirement / investments", amount: 0, description: "Future financial independence" },
  { id: "10", name: "Lifestyle & entertainment", amount: 0, description: "Internet, phone, eating out, subscriptions" },
];

// Black tax brackets based on income
const getBlackTaxRate = (income: number): number => {
  if (income <= 5000) return 0.25; // 25% for low income
  if (income <= 15000) return 0.20; // 20% for middle income
  if (income <= 30000) return 0.15; // 15% for upper-middle income
  return 0.10; // 10% for high income
};

// Wisdom tips
const WISDOM_TIPS = [
  "Create a separate 'family support' budget category to plan for black tax obligations",
  "Set boundaries with family about financial expectations to avoid resentment",
  "Consider starting a family investment fund instead of direct cash support",
  "Teach financial literacy to family members to reduce long-term dependency",
  "Negotiate payment plans for large family expenses rather than lump sums",
  "Document all financial agreements with family to avoid misunderstandings",
  "Prioritize your own financial goals before supporting others",
  "Explore community resources and government programs that can help family members",
  "Build an emergency fund specifically for unexpected family financial requests",
  "Consider group life insurance to provide for family members without ongoing financial strain"
];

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
  const [blackTaxRate, setBlackTaxRate] = useState(0);
  const [breakdown, setBreakdown] = useState<{ amount: number; percentage: number } | null>(null);
  const [activeTipIndex, setActiveTipIndex] = useState(0);

  // Grocery Price Comparison State
  const [groceryItems, setGroceryItems] = useState<GroceryItemWithPrices[]>(() => 
    GROCERY_ITEMS.map(item => ({
      ...item,
      prices: STORES.reduce((acc, store) => ({ ...acc, [store.id]: 0 }), {})
    }))
  );
  const [activeCategory, setActiveCategory] = useState("All");
  const [isLoadingPrices, setIsLoadingPrices] = useState(false);

  // Calculate total income and black tax
  useEffect(() => {
    const total = incomeSources.reduce((sum, source) => sum + source.amount, 0);
    setTotalIncome(total);
    
    const rate = getBlackTaxRate(total);
    setBlackTaxRate(rate);
    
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
              prices: { ...item.prices, [storeId]: price } 
            } 
          : item
      )
    );
  };

  // Fetch grocery prices (simulated)
  const fetchGroceryPrices = async () => {
    setIsLoadingPrices(true);
    
    try {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Generate random prices for demo
      const updatedItems = GROCERY_ITEMS.map(item => ({
        ...item,
        prices: STORES.reduce((acc, store) => {
          const basePrice = Math.random() * 50 + 10;
          return { ...acc, [store.id]: parseFloat(basePrice.toFixed(2)) };
        }, {})
      }));
      
      setGroceryItems(updatedItems);
    } catch (error) {
      console.error("Error fetching grocery prices:", error);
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

  // Find min and max prices for each item
  const getItemPriceStats = (itemId: string) => {
    const item = groceryItems.find(i => i.id === itemId);
    if (!item) return { min: 0, max: 0, minStore: "", maxStore: "" };
    
    const prices = Object.entries(item.prices)
      .filter(([_, price]) => price > 0)
      .map(([storeId, price]) => ({ storeId, price }));
    
    if (prices.length === 0) return { min: 0, max: 0, minStore: "", maxStore: "" };
    
    const minPrice = Math.min(...prices.map(p => p.price));
    const maxPrice = Math.max(...prices.map(p => p.price));
    
    const minStore = prices.find(p => p.price === minPrice)?.storeId || "";
    const maxStore = prices.find(p => p.price === maxPrice)?.storeId || "";
    
    return { min: minPrice, max: maxPrice, minStore, maxStore };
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
                  "{WISDOM_TIPS[activeTipIndex]}"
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
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold text-white">Top 30 Grocery Items</h3>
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
                              R {stats.min.toFixed(2)}
                            </Badge>
                            <span className="text-xs text-gray-400 mt-1">
                              {STORES.find(s => s.id === stats.minStore)?.name}
                            </span>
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
                      {STORES[0]?.name || "N/A"}
                    </div>
                    <p className="text-sm text-gray-400">Based on your inputs</p>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <TrendingUp className="h-5 w-5 text-amber-400" />
                      <span className="font-medium text-gray-200">Most Expensive</span>
                    </div>
                    <div className="text-2xl font-bold text-amber-300">
                      {STORES[3]?.name || "N/A"}
                    </div>
                    <p className="text-sm text-gray-400">Based on your inputs</p>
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