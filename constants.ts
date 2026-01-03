
import { Upgrade } from './types';

export const INITIAL_CASH = 400000; // Increased to allow for down payments on realistic CA properties
export const MAX_MARKET_PROPERTIES = 12;
export const MONTH_DURATION_MS = 15 * 60 * 1000;
export const MORTGAGE_INTEREST_RATE = 0.065; 
export const MORTGAGE_TERM_MONTHS = 360;
export const TAX_RATE_ANNUAL = 0.0125; // California Average (Prop 13 context)
export const DOWN_PAYMENT_MIN_PCT = 0.20;
export const ANNUAL_APPRECIATION_BASE = 0.045; // California historical average

export const PROPERTY_MANAGEMENT_FEE_PCT = 0.05; // 5% of rent
export const MAINTENANCE_FEE_PCT = 0.01; // 1% of rent

export const INSURANCE_MONTHLY = {
  Low: 280,     // Bakersfield / Central Valley
  Mid: 650,     // Suburban LA / San Diego / SF
  Luxury: 1800,  // Coastal Malibu / Silicon Valley / Hills
  Exclusive: 6500, // High-value fire/flood zones (Bel Air, Beverly Park)
};

export const UPGRADES: Upgrade[] = [
  { id: 'u1', name: 'Designer Interior Paint', description: 'Premium eco-friendly paint for the unit.', cost: 6000, valueBoost: 0.02, conditionBoost: 15, isApplied: false, scope: 'unit' },
  { id: 'u2', name: 'Chef\'s Kitchen', description: 'High-end appliances and stone countertops.', cost: 35000, valueBoost: 0.10, conditionBoost: 35, isApplied: false, scope: 'unit' },
  { id: 'u3', name: 'Spa Bathroom', description: 'Luxury tiling and rain shower heads.', cost: 18000, valueBoost: 0.06, conditionBoost: 25, isApplied: false, scope: 'unit' },
  { id: 'u4', name: 'Tesla Solar Roof', description: 'Energy efficiency for the CA sun.', cost: 45000, valueBoost: 0.07, conditionBoost: 15, isApplied: false, scope: 'building' },
  { id: 'u5', name: 'Xeriscape Garden', description: 'Drought-tolerant native California landscaping.', cost: 15000, valueBoost: 0.04, conditionBoost: 20, isApplied: false, scope: 'building' },
  { id: 'u6', name: 'Canyon-View Infinity Pool', description: 'Essential amenity for elite CA estates.', cost: 180000, valueBoost: 0.18, conditionBoost: 10, isApplied: false, scope: 'building' },
];

export const NEIGHBORHOODS = {
  Low: { minPrice: 350000, maxPrice: 650000, multiplier: 1.0, rentMultiplier: 0.0065 }, // High yield (Bakersfield)
  Mid: { minPrice: 1200000, maxPrice: 2800000, multiplier: 1.5, rentMultiplier: 0.0048 }, // Moderate yield (Suburban LA/SF)
  Luxury: { minPrice: 6500000, maxPrice: 18000000, multiplier: 2.5, rentMultiplier: 0.0035 }, // Appreciation play
  Exclusive: { minPrice: 35000000, maxPrice: 120000000, multiplier: 5.0, rentMultiplier: 0.0022 }, // Ultra-luxury ego assets
};
