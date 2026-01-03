
export type PropertyType = 'Single Family' | 'Duplex' | 'Triplex' | 'Fourplex';

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  cost: number;
  valueBoost: number;
  conditionBoost: number;
  isApplied: boolean;
  scope: 'building' | 'unit';
}

export interface Unit {
  id: string;
  name: string;
  isRented: boolean;
  rentAmount: number;
  condition: number;
  upgrades: Upgrade[];
}

export interface Property {
  id: string;
  name: string;
  address: string;
  description: string;
  image: string;
  type: PropertyType;
  units: Unit[];
  basePrice: number;
  currentValue: number;
  condition: number; // Building overall condition
  neighborhood: 'Low' | 'Mid' | 'Luxury' | 'Exclusive';
  upgrades: Upgrade[]; // Building-wide upgrades
  isOwned: boolean;
  purchasePrice?: number;
  purchaseMonth?: number; // Added to track hold time
  
  // Financial expansion
  loanBalance: number;
  monthlyMortgagePayment: number;
  monthlyTaxes: number;
  monthlyInsurance: number;
  lastMonthlyPnL: number;
}

export interface GameState {
  cash: number;
  month: number;
  portfolio: Property[];
  market: Property[];
  reputation: number;
  notifications: Notification[];
  nextMonthTimestamp: number;
}

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
  timestamp: number;
}

export interface MarketEvent {
  title: string;
  description: string;
  multiplier: number;
}
