# Black Tax Budgeting Tool

A comprehensive budgeting application designed specifically for South Africans to manage financial obligations and compare grocery prices across major retailers.

## Features

### 🧮 Black Tax Calculator
- Calculate financial obligations based on income brackets
- Multiple income source tracking (Salary, Freelance, Investments)
- Automatic black tax rate calculation (10-25% based on income level)
- Visual progress bars and breakdowns

### 💰 Budget Allocation
- 10 comprehensive budget categories
- Real-time remaining income calculation
- Detailed descriptions for each category
- Visual budget tracking

### 🛒 Grocery Price Comparison
- Compare prices across 5 major South African retailers
- 30 essential grocery items
- Category filtering (Bakery, Pantry, Dairy, Meat, etc.)
- Best price highlighting
- Simulated price fetching with loading animations

### 💡 Financial Wisdom
- Rotating financial tips every 8 seconds
- Interactive tip navigation
- 10 practical financial advice tips for managing black tax

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: Radix UI + Custom components
- **Icons**: Lucide React
- **Deployment**: Vercel

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository
```bash
git clone https://github.com/yourusername/black-tax.git
cd black-tax
```

2. Install dependencies
```bash
npm install
```

3. Run the development server
```bash
npm run dev
```

4. Open [http://localhost:3002](http://localhost:3002) in your browser

## Usage

1. **Enter Income Sources**: Input your monthly income from salary, freelance work, and investments
2. **Set Budget Allocations**: Allocate funds to different budget categories
3. **View Black Tax Calculation**: See your calculated black tax obligation based on income level
4. **Compare Grocery Prices**: Enter prices for grocery items across different stores
5. **Get Financial Tips**: Read rotating wisdom tips for managing financial obligations

## Black Tax Calculation

The app uses income-based brackets to calculate black tax obligations:

- **Low Income (≤R5,000)**: 25%
- **Middle Income (R5,001-R15,000)**: 20%
- **Upper-Middle Income (R15,001-R30,000)**: 15%
- **High Income (>R30,000)**: 10%

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Designed for the South African financial context
- Inspired by the need for better financial planning tools
- Built with modern web technologies for optimal performance

## Support

For support, email support@blacktax.app or create an issue in this repository.