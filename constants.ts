
import { Upgrade } from './types';

export const INITIAL_CASH = 400000; // Increased to allow for down payments on realistic CA properties
export const MAX_MARKET_PROPERTIES = 12;
export const MONTH_DURATION_MS = 15 * 60 * 1000;
export const MORTGAGE_INTEREST_RATE = 0.065; 
export const MORTGAGE_TERM_MONTHS = 360;
export const TAX_RATE_ANNUAL = 0.0125; // California Average (Prop 13 context)
export const DOWN_PAYMENT_MIN_PCT = 0.20;
export const ANNUAL_APPRECIATION_BASE = 0.02; // 2% annual increase trend

export const PROPERTY_MANAGEMENT_FEE_PCT = 0.05; // 5% of rent
export const MAINTENANCE_FEE_PCT = 0.01; // 1% of rent

export const INSURANCE_MONTHLY = {
  Low: 280,     // Bakersfield / Central Valley
  Mid: 650,     // Suburban LA / San Diego / SF
  Luxury: 1800,  // Coastal Malibu / Silicon Valley / Hills
  Exclusive: 6500, // High-value fire/flood zones (Bel Air, Beverly Park)
};

/**
 * UPGRADES
 * cost: Base cost (will be scaled by neighborhood in propertyData)
 * valueBoost: ROI Multiplier (e.g. 1.5 means adding $1.50 in value for every $1.00 spent)
 */
export const UPGRADES: Upgrade[] = [
  { id: 'u1', name: 'Premium Interior Paint', description: 'Designer palette with high-durability finish.', cost: 4500, valueBoost: 1.8, conditionBoost: 15, isApplied: false, scope: 'unit' },
  { id: 'u2', name: 'Chef\'s Kitchen', description: 'Professional appliances and quartz countertops.', cost: 38000, valueBoost: 1.4, conditionBoost: 35, isApplied: false, scope: 'unit' },
  { id: 'u3', name: 'Luxury Spa Bath', description: 'Frameless glass shower and heated floors.', cost: 22000, valueBoost: 1.5, conditionBoost: 25, isApplied: false, scope: 'unit' },
  { id: 'u4', name: 'Energy Intelligence Pack', description: 'Smart HVAC and solar-ready infrastructure.', cost: 25000, valueBoost: 1.1, conditionBoost: 15, isApplied: false, scope: 'building' },
  { id: 'u5', name: 'Architectural Landscaping', description: 'Drought-tolerant native California xeriscaping.', cost: 18000, valueBoost: 1.6, conditionBoost: 20, isApplied: false, scope: 'building' },
  { id: 'u6', name: 'Resort Pool & Pavilion', description: 'Custom outdoor living and heated salt-water pool.', cost: 120000, valueBoost: 0.85, conditionBoost: 10, isApplied: false, scope: 'building' },
];

export const NEIGHBORHOODS = {
  Low: { minPrice: 350000, maxPrice: 650000, multiplier: 1.0, rentMultiplier: 0.0065 }, // High yield (Bakersfield)
  Mid: { minPrice: 1200000, maxPrice: 2800000, multiplier: 1.8, rentMultiplier: 0.0048 }, // Moderate yield (Suburban LA/SF)
  Luxury: { minPrice: 6500000, maxPrice: 18000000, multiplier: 3.5, rentMultiplier: 0.0035 }, // Appreciation play
  Exclusive: { minPrice: 35000000, maxPrice: 120000000, multiplier: 8.5, rentMultiplier: 0.0022 }, // Ultra-luxury ego assets
};
