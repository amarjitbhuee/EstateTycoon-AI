
import React from 'react';
import { Property } from '../types';
import { TAX_RATE_ANNUAL, INSURANCE_MONTHLY, MORTGAGE_INTEREST_RATE, MORTGAGE_TERM_MONTHS, DOWN_PAYMENT_MIN_PCT, PROPERTY_MANAGEMENT_FEE_PCT, MAINTENANCE_FEE_PCT } from '../constants';

interface PropertyCardProps {
  property: Property;
  onAction: (p: Property) => void;
  actionLabel: string;
  isActionDisabled?: boolean;
}

const PropertyCard: React.FC<PropertyCardProps> = ({ property, onAction, actionLabel, isActionDisabled }) => {
  // Financial Projection Logic (Estimated if not owned)
  const annualTaxes = property.basePrice * TAX_RATE_ANNUAL;
  const monthlyTaxes = annualTaxes / 12;
  const monthlyInsurance = INSURANCE_MONTHLY[property.neighborhood];
  const monthlyGrossRent = property.units.reduce((acc, u) => acc + u.rentAmount, 0);
  
  // Calculate Mortgage Estimate (7% interest, 20% down default)
  const loanAmount = property.basePrice * (1 - DOWN_PAYMENT_MIN_PCT);
  const monthlyRate = MORTGAGE_INTEREST_RATE / 12;
  const estMortgage = loanAmount > 0 
    ? (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, MORTGAGE_TERM_MONTHS)) / (Math.pow(1 + monthlyRate, MORTGAGE_TERM_MONTHS) - 1)
    : 0;

  // Operating Fees
  const estMgmtFee = monthlyGrossRent * PROPERTY_MANAGEMENT_FEE_PCT;
  const estMaintenanceFee = monthlyGrossRent * MAINTENANCE_FEE_PCT;

  // Potential NOI (Net Operating Income) = Gross Rent - Taxes - Insurance - Mgmt - Maintenance
  const potentialNOI = (monthlyGrossRent * 12) - annualTaxes - (monthlyInsurance * 12) - (estMgmtFee * 12) - (estMaintenanceFee * 12);
  const capRate = (potentialNOI / property.basePrice) * 100;

  // Actual current numbers if owned
  const currentRent = property.units.reduce((acc, u) => u.isRented ? acc + u.rentAmount : acc, 0);
  const currentMgmtFee = currentRent * PROPERTY_MANAGEMENT_FEE_PCT;
  const currentMaintenanceFee = currentRent * MAINTENANCE_FEE_PCT;
  const ownedExpenses = property.monthlyMortgagePayment + property.monthlyTaxes + property.monthlyInsurance + currentMgmtFee + currentMaintenanceFee;
  
  // Projections: If owned, use real numbers. If not, include the est mortgage at standard 20% down.
  const cashFlow = property.isOwned 
    ? currentRent - ownedExpenses 
    : monthlyGrossRent - (estMortgage + monthlyTaxes + monthlyInsurance + estMgmtFee + estMaintenanceFee);

  const occupiedUnits = property.units.filter(u => u.isRented).length;

  return (
    <div className="bg-white rounded-[2rem] overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-100 group flex flex-col h-full">
      <div className="relative h-40 lg:h-48 overflow-hidden">
        <img src={property.image} alt={property.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 bg-slate-200" />
        <div className="absolute top-4 left-4 flex flex-col gap-1.5">
          <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest backdrop-blur-md shadow-lg ${
            property.neighborhood === 'Exclusive' ? 'bg-amber-400/90 text-amber-950' :
            property.neighborhood === 'Luxury' ? 'bg-purple-500/90 text-white' :
            property.neighborhood === 'Mid' ? 'bg-blue-500/90 text-white' : 'bg-slate-600/90 text-white'
          }`}>{property.neighborhood}</span>
          <span className="px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest backdrop-blur-md shadow-lg bg-white/90 text-slate-900 border border-white/20">{property.units.length > 1 ? `${property.units.length} Units` : 'Single Family'}</span>
          {property.isOwned && (
             <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest backdrop-blur-md shadow-lg ${occupiedUnits === property.units.length ? 'bg-green-500/90 text-white' : occupiedUnits > 0 ? 'bg-amber-500/90 text-white' : 'bg-red-500/90 text-white'}`}>{occupiedUnits}/{property.units.length} Leased</span>
          )}
        </div>
        <div className="absolute bottom-4 right-4">
           <div className={`px-3 py-1 rounded-xl text-[10px] font-black shadow-lg backdrop-blur-md ${cashFlow >= 0 ? 'bg-white/90 text-green-600 border border-green-100' : 'bg-red-500/90 text-white'}`}>{property.isOwned ? 'NET ' : 'PROJ. '}{cashFlow >= 0 ? '+' : ''}${Math.floor(cashFlow).toLocaleString()}/mo</div>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <div className="flex justify-between items-start mb-1"><h3 className="text-sm font-black text-slate-900 truncate pr-2" title={property.name}>{property.name}</h3><span className="text-blue-600 font-black text-sm whitespace-nowrap">${property.currentValue.toLocaleString()}</span></div>
        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tight mb-4 flex items-center"><i className="fa-solid fa-location-dot mr-1 text-slate-300"></i> {property.address.split(',')[0]}</p>
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-slate-50 p-2 rounded-xl border border-slate-100"><p className="text-[8px] text-slate-400 font-black uppercase">Cap Rate</p><p className="text-[11px] font-black text-slate-700">{capRate.toFixed(1)}%</p></div>
          <div className="bg-slate-50 p-2 rounded-xl border border-slate-100"><p className="text-[8px] text-slate-400 font-black uppercase">Unit Rent</p><p className="text-[11px] font-black text-slate-700">${Math.floor(property.units[0].rentAmount).toLocaleString()}</p></div>
        </div>
        <div className="mb-5 mt-auto">
          <div className="flex justify-between text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5"><span>Condition</span><span>{property.condition}%</span></div>
          <div className="w-full bg-slate-50 rounded-full h-1 p-0.5"><div className={`h-full rounded-full transition-all duration-1000 ${property.condition > 80 ? 'bg-green-500' : property.condition > 40 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${property.condition}%` }} /></div>
        </div>
        <button onClick={() => onAction(property)} disabled={isActionDisabled} className={`w-full py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${isActionDisabled ? 'bg-slate-50 text-slate-300 cursor-not-allowed border border-slate-100' : 'bg-slate-900 text-white hover:bg-slate-800 shadow-lg active:scale-[0.98]'}`}>{actionLabel}</button>
      </div>
    </div>
  );
};

export default PropertyCard;
