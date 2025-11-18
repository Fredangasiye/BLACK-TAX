export type IncomeSource = {
  id: string;
  name: string;
  amount: number;
};

export type BudgetCategory = {
  id: string;
  name: string;
  amount: number;
  description: string;
};

export type GroceryItem = {
  id: string;
  name: string;
  category: string;
};

export type Store = {
  id: string;
  name: string;
  color: string;
};

export const STORES: Store[] = [
  { id: "1", name: "Shoprite", color: "bg-blue-500" },
  { id: "2", name: "Pick n Pay", color: "bg-green-500" },
  { id: "3", name: "Woolworths", color: "bg-purple-500" },
  { id: "4", name: "Checkers", color: "bg-red-500" },
  { id: "5", name: "Spar", color: "bg-yellow-500" },
];

export const GROCERY_ITEMS: GroceryItem[] = [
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

export const BUDGET_CATEGORIES: BudgetCategory[] = [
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

export const WISDOM_TIPS = [
  "Create a separate 'family support' budget category to plan for black tax obligations",
  "Set boundaries with family about financial expectations to avoid resentment",
  "Consider starting a family investment fund instead of direct cash support",
  "Teach financial literacy to family members to reduce long-term dependency",
  "Negotiate payment plans for large family expenses rather than lump sums",
  "Document all financial agreements with family to avoid misunderstandings",
  "Prioritize your own financial goals before supporting others",
  "Explore community resources and government programs that can help family members",
  "Build an emergency fund specifically for unexpected family financial requests",
  "Consider group life insurance to provide for family members without ongoing financial strain",
];

export const getBlackTaxRate = (income: number): number => {
  if (income <= 5000) return 0.25;
  if (income <= 15000) return 0.2;
  if (income <= 30000) return 0.15;
  return 0.1;
};

