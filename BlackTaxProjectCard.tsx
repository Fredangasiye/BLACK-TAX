import React from 'react';
import { ExternalLink, Github, DollarSign, Calculator, ShoppingCart, Lightbulb } from 'lucide-react';

const BlackTaxProjectCard = () => {
  return (
    <div className="group relative bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-6 border border-gray-700 hover:border-yellow-500/50 transition-all duration-300 hover:shadow-2xl hover:shadow-yellow-500/10">
      {/* Featured Badge */}
      <div className="absolute -top-3 -right-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
        <span>🚀</span>
        <span>Featured</span>
      </div>

      {/* Project Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-xl flex items-center justify-center text-2xl">
            💰
          </div>
          <div>
            <h3 className="text-xl font-bold text-white group-hover:text-yellow-400 transition-colors">
              Black Tax Budgeting Tool
            </h3>
            <p className="text-gray-400 text-sm">AI-powered financial planning</p>
          </div>
        </div>
      </div>

      {/* Description */}
      <p className="text-gray-300 mb-4 leading-relaxed">
        Comprehensive budgeting tool designed specifically for South Africans to manage financial obligations, 
        calculate black tax, and compare grocery prices across major retailers.
      </p>

      {/* Features */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="flex items-center gap-2 text-sm text-gray-300">
          <Calculator className="w-4 h-4 text-yellow-500" />
          <span>Tax Calculator</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-300">
          <ShoppingCart className="w-4 h-4 text-green-500" />
          <span>Price Comparison</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-300">
          <DollarSign className="w-4 h-4 text-blue-500" />
          <span>Budget Planning</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-300">
          <Lightbulb className="w-4 h-4 text-purple-500" />
          <span>Financial Tips</span>
        </div>
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-2 mb-4">
        <span className="px-2 py-1 bg-yellow-500/20 text-yellow-400 text-xs rounded-full">finance</span>
        <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full">south-africa</span>
        <span className="px-2 py-1 bg-blue-500/20 text-blue-400 text-xs rounded-full">ai-powered</span>
        <span className="px-2 py-1 bg-purple-500/20 text-purple-400 text-xs rounded-full">flagship</span>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        <a
          href="https://black-am72z8z8v-freds-projects-7c342310.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-600 hover:to-yellow-700 text-black font-semibold py-2 px-4 rounded-lg transition-all duration-200 flex items-center justify-center gap-2 group-hover:shadow-lg group-hover:shadow-yellow-500/25"
        >
          <ExternalLink className="w-4 h-4" />
          Visit App
        </a>
        <a
          href="https://github.com/YOUR_USERNAME/black-tax"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 border border-gray-600 hover:border-gray-500 text-gray-300 hover:text-white rounded-lg transition-all duration-200 flex items-center justify-center"
        >
          <Github className="w-4 h-4" />
        </a>
      </div>

      {/* Stats */}
      <div className="mt-4 pt-4 border-t border-gray-700">
        <div className="flex justify-between text-sm text-gray-400">
          <span>Next.js 15</span>
          <span>TypeScript</span>
          <span>Tailwind CSS</span>
          <span>Vercel</span>
        </div>
      </div>
    </div>
  );
};

export default BlackTaxProjectCard;