
import { Property, PropertyType, Unit } from './types';
import { UPGRADES, NEIGHBORHOODS } from './constants';

export interface PropertyTemplate {
  name: string;
  address: string;
  description: string;
  neighborhood: 'Low' | 'Mid' | 'Luxury' | 'Exclusive';
  type: PropertyType;
}

const lowNames = [
  "Bakersfield Oildale Fixer", "Riverside Bungalow", "San Bernardino Ranch", "Fresno Starter", 
  "Bakersfield Panorama Cottage", "Stockton Duplex", "Modesto Classic", "Lancaster Heights", 
  "Victorville Studio", "Bakersfield Eastside Row", "Kern River Cottage", "Bakersfield Hilltop Starter",
  "Bakersfield Southside Garden", "Bakersfield Downtown Loft Conversion"
];
const lowAdrs = [
  "California Ave, Bakersfield", "Truxtun Ave, Bakersfield", "Chester Ave, Bakersfield", 
  "Magnolia Ave, Riverside", "Orange St, San Bernardino", "Vineyard Rd, Fresno", 
  "Sierra Way, Kern", "Valley Blvd, Modesto", "Foothill Dr, Lancaster", "Canyon Rd, Victorville",
  "Union Ave, Bakersfield", "H St, Bakersfield"
];

const midNames = [
  "Silver Lake Mid-Century", "Pasadena Craftsman", "Echo Park Duplex", 
  "San Diego Coastal", "Irvine Suburban", "Santa Barbara Spanish", "Sacramento Victorian", 
  "Long Beach Loft", "Fullerton Estates", "Bakersfield Westchester Luxury",
  "Bakersfield Seven Oaks Executive"
];
const midAdrs = [
  "Sunset Blvd, LA", "Orange Grove Blvd, Pasadena", "Glendale Ave, Glendale", "Pacific Hwy, San Diego", 
  "Culver Blvd, Culver City", "Wilshire Blvd, LA", "Lombard St, San Francisco", "Westchester Dr, Bakersfield",
  "Ming Ave, Bakersfield"
];

const luxNames = [
  "Hollywood Hills Modern", "Silicon Valley Smart Home", "Newport Beachfront", "Monte Nido Estate", 
  "Laguna Sea Cliff", "Napa Valley Vineyard", "Carmel-by-the-Sea Villa", "Palo Alto Modern", 
  "Santa Monica Penthouse", "La Jolla Cove Manor"
];
const luxAdrs = [
  "Mulholland Dr, LA", "Sand Hill Rd, Menlo Park", "Blue Lagoon, Laguna Beach", 
  "Canyon Ridge, Malibu", "PCH Highway 1, Malibu", "Silverado Trail, Napa", 
  "Scenic Dr, Carmel", "University Ave, Palo Alto", "Montana Ave, Santa Monica", "Coast Blvd, La Jolla"
];

const exNames = [
  "Bel Air Sanctuary", "Malibu Landmark Estate", "Atherton Compound", "Montecito Regency", 
  "Trousdale Estates Gem", "The Bird Streets Icon", "Hidden Hills Ranch", "Pacific Heights Manor", 
  "Beverly Park Fortress", "Hope Ranch Coastal"
];
const exAdrs = [
  "Nimes Rd, Bel Air", "Broad Beach Rd, Malibu", "Selby Lane, Atherton", 
  "Hot Springs Rd, Montecito", "Loma Vista Dr, Beverly Hills", "Blue Jay Way, LA", 
  "Round Meadow Rd, Hidden Hills", "Broadway, San Francisco", "Beverly Park Dr, Beverly Hills", "Marina Dr, Santa Barbara"
];

const types: PropertyType[] = ['Single Family', 'Duplex', 'Triplex', 'Fourplex'];

const generateTemplates = () => {
  const all: PropertyTemplate[] = [];
  // Generating 100 properties total, ensuring heavy representation in Bakersfield for the high-yield tier
  for(let i=0; i<40; i++) all.push({ name: lowNames[i % lowNames.length], address: `${1000 + i} ${lowAdrs[i % lowAdrs.length]}`, description: "A high-yield starter home in a developing California sub-market with strong cash flow potential.", neighborhood: 'Low', type: types[i % 3] });
  for(let i=0; i<30; i++) all.push({ name: midNames[i % midNames.length], address: `${2000 + i} ${midAdrs[i % midAdrs.length]}`, description: "A balanced asset in an established California metro area, offering a mix of appreciation and steady rental income.", neighborhood: 'Mid', type: types[i % 4] });
  for(let i=0; i<20; i++) all.push({ name: luxNames[i % luxNames.length], address: `${500 + i} ${luxAdrs[i % luxAdrs.length]}`, description: "A premier coastal luxury asset with significant appreciation potential and high-profile tenant appeal.", neighborhood: 'Luxury', type: types[i % 2 === 0 ? 0 : 3] });
  for(let i=0; i<10; i++) all.push({ name: exNames[i % exNames.length], address: `${100 + i} ${exAdrs[i % exAdrs.length]}`, description: "An ultra-luxury architectural trophy asset in the world's most exclusive zip codes.", neighborhood: 'Exclusive', type: i % 3 === 0 ? 'Fourplex' : 'Single Family' });
  return all;
};

export const HARDCODED_PROPERTIES: Property[] = generateTemplates().map((t, index) => {
  const settings = NEIGHBORHOODS[t.neighborhood];
  const unitCount = t.type === 'Single Family' ? 1 : t.type === 'Duplex' ? 2 : t.type === 'Triplex' ? 3 : 4;
  
  const multiUnitMultiplier = 1 + (unitCount - 1) * 0.65; 
  const rawBasePrice = Math.floor(Math.random() * (settings.maxPrice - settings.minPrice) + settings.minPrice);
  const basePrice = Math.floor(rawBasePrice * multiUnitMultiplier);
  
  const condition = Math.floor(Math.random() * 45) + 25; 

  const units: Unit[] = [];
  const totalMonthlyRent = basePrice * settings.rentMultiplier;
  const baseRentPerUnit = Math.floor(totalMonthlyRent / unitCount);
  
  const unitUpgrades = UPGRADES.filter(u => u.scope === 'unit').map(u => ({
    ...u,
    cost: Math.floor(u.cost * settings.multiplier)
  }));
  const buildingUpgrades = UPGRADES.filter(u => u.scope === 'building').map(u => ({
    ...u,
    cost: Math.floor(u.cost * settings.multiplier)
  }));

  for (let i = 0; i < unitCount; i++) {
    units.push({
      id: `unit-${index}-${i}`,
      name: unitCount === 1 ? 'Main Residence' : `Unit ${String.fromCharCode(65 + i)}`,
      isRented: false,
      rentAmount: baseRentPerUnit,
      condition: condition,
      upgrades: JSON.parse(JSON.stringify(unitUpgrades))
    });
  }
  
  return {
    id: `prop-${index}`,
    ...t,
    image: `https://picsum.photos/seed/${index + 999}/800/450`,
    basePrice,
    currentValue: basePrice,
    condition,
    upgrades: JSON.parse(JSON.stringify(buildingUpgrades)),
    isOwned: false,
    loanBalance: 0,
    monthlyMortgagePayment: 0,
    monthlyTaxes: 0,
    monthlyInsurance: 0,
    lastMonthlyPnL: 0,
    units
  };
});
