import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { GameState, Property, Notification, Upgrade, Unit } from './types';
import { 
  INITIAL_CASH, UPGRADES, NEIGHBORHOODS, MAX_MARKET_PROPERTIES, 
  MONTH_DURATION_MS, TAX_RATE_ANNUAL, INSURANCE_MONTHLY, 
  MORTGAGE_INTEREST_RATE, MORTGAGE_TERM_MONTHS, DOWN_PAYMENT_MIN_PCT,
  ANNUAL_APPRECIATION_BASE, PROPERTY_MANAGEMENT_FEE_PCT, MAINTENANCE_FEE_PCT
} from './constants';
import { HARDCODED_PROPERTIES } from './propertyData';
import { generateMarketEvent, generatePropertyImage } from './services/geminiService';
import PropertyCard from './components/PropertyCard';

type TabType = 'market' | 'portfolio' | 'menu';
type SortType = 'price' | 'capRate' | 'condition' | 'unitRent';
type SortOrder = 'asc' | 'desc';

interface LeadForm {
  name: string;
  email: string;
  phone: string;
  location: string;
  message: string;
  consent: boolean;
}

const Disclaimer: React.FC = () => (
  <div className="bg-amber-50/50 border border-amber-100 p-4 rounded-2xl mb-8">
    <p className="text-[10px] text-amber-800 font-semibold leading-relaxed uppercase tracking-tight text-center">
      <i className="fa-solid fa-triangle-exclamation mr-2"></i>
      Entertainment Purpose Only: All property values, rental yields, expenses, and market fluctuations are simulated. This data is not accurate or reliable for real-world real estate investing or financial planning.
    </p>
  </div>
);

const App: React.FC = () => {
  const [state, setState] = useState<GameState>({
    cash: INITIAL_CASH,
    month: 1,
    portfolio: [],
    market: [],
    reputation: 10,
    notifications: [],
    nextMonthTimestamp: Date.now() + MONTH_DURATION_MS
  });

  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [activeUnitId, setActiveUnitId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('market');
  const [currentTime, setCurrentTime] = useState(Date.now());
  
  // Realtor Lead State
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [leadForm, setLeadForm] = useState<LeadForm>({ 
    name: '', 
    email: '', 
    phone: '', 
    location: '',
    message: '',
    consent: false 
  });

  // Interaction State
  const [downPaymentPct, setDownPaymentPct] = useState(DOWN_PAYMENT_MIN_PCT);
  const [sortBy, setSortBy] = useState<SortType>('price');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
      if (Date.now() >= stateRef.current.nextMonthTimestamp) {
        processMonthEnd();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (selectedProperty && !selectedProperty.isOwned) {
      setDownPaymentPct(DOWN_PAYMENT_MIN_PCT);
    }
  }, [selectedProperty]);

  const addNotification = (message: string, type: Notification['type'] = 'info') => {
    const newNotif: Notification = {
      id: Math.random().toString(36).substr(2, 9),
      message,
      type,
      timestamp: Date.now()
    };
    setState(prev => ({
      ...prev,
      notifications: [newNotif, ...prev.notifications].slice(0, 5)
    }));
  };

  const totalMonthlyCashFlow = useMemo(() => {
    return state.portfolio.reduce((total, p) => {
      const taxes = (p.purchasePrice || p.basePrice) * (TAX_RATE_ANNUAL / 12);
      const insurance = INSURANCE_MONTHLY[p.neighborhood];
      const income = p.units.reduce((acc, u) => u.isRented ? acc + u.rentAmount : acc, 0);
      const mgmtFee = income * PROPERTY_MANAGEMENT_FEE_PCT;
      const maintenanceFee = income * MAINTENANCE_FEE_PCT;
      const pnl = income - (p.monthlyMortgagePayment + taxes + insurance + mgmtFee + maintenanceFee);
      return total + pnl;
    }, 0);
  }, [state.portfolio]);

  const processMonthEnd = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    const event = await generateMarketEvent();
    const monthlyBaseline = 1 + (ANNUAL_APPRECIATION_BASE / 12);

    setState(prev => {
      let totalPnlThisMonth = 0;
      const updatedPortfolio = prev.portfolio.map(p => {
        const taxes = (p.purchasePrice || p.basePrice) * (TAX_RATE_ANNUAL / 12);
        const insurance = INSURANCE_MONTHLY[p.neighborhood];
        const income = p.units.reduce((acc, u) => u.isRented ? acc + u.rentAmount : acc, 0);
        const mgmtFee = income * PROPERTY_MANAGEMENT_FEE_PCT;
        const maintenanceFee = income * MAINTENANCE_FEE_PCT;
        const pnl = income - (p.monthlyMortgagePayment + taxes + insurance + mgmtFee + maintenanceFee);
        totalPnlThisMonth += pnl;

        const totalMarketMultiplier = event.multiplier * monthlyBaseline;
        
        let newLoanBalance = p.loanBalance;
        if (p.loanBalance > 0) {
          const monthlyRate = MORTGAGE_INTEREST_RATE / 12;
          const interestPortion = p.loanBalance * monthlyRate;
          const principalPortion = Math.min(p.loanBalance, p.monthlyMortgagePayment - interestPortion);
          newLoanBalance = Math.max(0, p.loanBalance - principalPortion);
        }

        return {
          ...p,
          currentValue: Math.floor(p.currentValue * totalMarketMultiplier),
          loanBalance: Math.floor(newLoanBalance),
          lastMonthlyPnL: pnl,
          monthlyTaxes: taxes,
          monthlyInsurance: insurance
        };
      });

      return {
        ...prev,
        month: prev.month + 1,
        cash: prev.cash + totalPnlThisMonth,
        portfolio: updatedPortfolio,
        nextMonthTimestamp: Date.now() + MONTH_DURATION_MS
      };
    });
    addNotification(`Month ${stateRef.current.month} End: ${event.title}`, event.multiplier >= 1 ? 'success' : 'warning');
    await refreshMarket();
    setIsProcessing(false);
  };

  const refreshMarket = useCallback(async () => {
    setIsProcessing(true);
    // Calculate the cumulative appreciation factor for the current month
    const trendFactor = Math.pow(1 + (ANNUAL_APPRECIATION_BASE / 12), stateRef.current.month - 1);

    const availablePool = HARDCODED_PROPERTIES
      .filter(p => !stateRef.current.portfolio.some(owned => owned.id === p.id))
      .map(p => ({
        ...p,
        basePrice: Math.floor(p.basePrice * trendFactor),
        currentValue: Math.floor(p.currentValue * trendFactor),
        units: p.units.map(u => ({
          ...u,
          rentAmount: Math.floor(u.rentAmount * trendFactor)
        }))
      }));

    // Split pool to ensure Bakersfield representation (10% minimum)
    const bakersfieldPool = availablePool.filter(p => 
      p.name.toLowerCase().includes('bakersfield') || 
      p.address.toLowerCase().includes('bakersfield')
    );
    const otherPool = availablePool.filter(p => 
      !p.name.toLowerCase().includes('bakersfield') && 
      !p.address.toLowerCase().includes('bakersfield')
    );

    const minBakersfieldCount = Math.ceil(MAX_MARKET_PROPERTIES * 0.10);
    const selectedPool: Property[] = [];

    // Ensure Bakersfield properties are included if available
    const bakCopy = [...bakersfieldPool];
    for (let i = 0; i < minBakersfieldCount && bakCopy.length > 0; i++) {
      selectedPool.push(bakCopy.splice(Math.floor(Math.random() * bakCopy.length), 1)[0]);
    }

    // Fill the rest of the market slots
    const remainingPool = [...bakCopy, ...otherPool];
    while (selectedPool.length < Math.min(MAX_MARKET_PROPERTIES, availablePool.length) && remainingPool.length > 0) {
      selectedPool.push(remainingPool.splice(Math.floor(Math.random() * remainingPool.length), 1)[0]);
    }

    // Shuffle the final selection so Bakersfield isn't always first
    for (let i = selectedPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [selectedPool[i], selectedPool[j]] = [selectedPool[j], selectedPool[i]];
    }

    setState(prev => ({ ...prev, market: selectedPool }));
    setIsProcessing(false);
    
    selectedPool.forEach(async (property) => {
      try {
        const aiImage = await generatePropertyImage(property);
        setState(prev => ({ ...prev, market: prev.market.map(m => m.id === property.id ? { ...m, image: aiImage } : m) }));
      } catch (err) {}
    });
  }, []);

  useEffect(() => { refreshMarket(); }, [refreshMarket]);

  const openPropertyModal = (p: Property) => {
    setSelectedProperty(p);
    if (p.units && p.units.length > 0) {
      setActiveUnitId(p.units[0].id);
    } else {
      setActiveUnitId(null);
    }
  };

  const buyProperty = (property: Property, customPct: number = DOWN_PAYMENT_MIN_PCT) => {
    const downPaymentAmount = property.basePrice * customPct;
    if (state.cash < downPaymentAmount) { addNotification("Insufficient funds!", "error"); return; }
    const loanAmount = property.basePrice - downPaymentAmount;
    const monthlyRate = MORTGAGE_INTEREST_RATE / 12;
    const mortgagePayment = loanAmount > 0 
      ? (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, MORTGAGE_TERM_MONTHS)) / (Math.pow(1 + monthlyRate, MORTGAGE_TERM_MONTHS) - 1)
      : 0;
    const newProperty: Property = { 
      ...property, 
      isOwned: true, 
      purchasePrice: property.basePrice, 
      purchaseMonth: state.month,
      loanBalance: loanAmount, 
      monthlyMortgagePayment: Math.floor(mortgagePayment), 
      monthlyTaxes: Math.floor(property.basePrice * (TAX_RATE_ANNUAL / 12)), 
      monthlyInsurance: INSURANCE_MONTHLY[property.neighborhood], 
      lastMonthlyPnL: 0 
    };
    setState(prev => ({ 
      ...prev, 
      cash: prev.cash - downPaymentAmount, 
      portfolio: [...prev.portfolio, newProperty], 
      market: prev.market.filter(p => p.id !== property.id) 
    }));
    addNotification(`Acquired ${property.name}`, "success");
    setActiveTab('portfolio');
    openPropertyModal(newProperty);
  };

  const sellProperty = (property: Property) => {
    const proceeds = property.currentValue - property.loanBalance;
    setState(prev => ({ ...prev, cash: prev.cash + proceeds, portfolio: prev.portfolio.filter(p => p.id !== property.id) }));
    addNotification(`Sold ${property.name}. Net proceeds: $${proceeds.toLocaleString()}`, "success");
    setSelectedProperty(null);
  };

  const toggleUnitRent = (propertyId: string, unitId: string) => {
    setState(prev => ({
      ...prev,
      portfolio: prev.portfolio.map(p => p.id === propertyId ? { ...p, units: p.units.map(u => u.id === unitId ? { ...u, isRented: !u.isRented } : u) } : p)
    }));
    setSelectedProperty(prev => prev && prev.id === propertyId ? { ...prev, units: prev.units.map(u => u.id === unitId ? { ...u, isRented: !u.isRented } : u) } : prev);
  };

  const applyUpgrade = (propertyId: string, upgrade: Upgrade, unitId?: string) => {
    if (state.cash < upgrade.cost) { addNotification("Insufficient funds!", "error"); return; }
    
    // Forced appreciation: Value increases by (Cost * ROI Multiplier)
    const valueAdd = Math.floor(upgrade.cost * upgrade.valueBoost);
    // Rent boost: Rents increase slightly relative to the value improvement
    const rentMultiplier = 1 + (upgrade.valueBoost * 0.05); 

    setState(prev => {
      const updatedPortfolio = prev.portfolio.map(p => {
        if (p.id === propertyId) {
          if (upgrade.scope === 'unit' && unitId) {
            return {
              ...p,
              condition: Math.min(100, p.condition + Math.floor(upgrade.conditionBoost / p.units.length)),
              units: p.units.map(u => u.id === unitId ? { ...u, condition: Math.min(100, u.condition + upgrade.conditionBoost), rentAmount: Math.floor(u.rentAmount * rentMultiplier), upgrades: u.upgrades.map(sup => sup.id === upgrade.id ? { ...sup, isApplied: true } : sup) } : u),
              currentValue: p.currentValue + valueAdd
            };
          } else if (upgrade.scope === 'building') {
            return {
              ...p,
              condition: Math.min(100, p.condition + upgrade.conditionBoost),
              currentValue: p.currentValue + valueAdd,
              units: p.units.map(u => ({ ...u, rentAmount: Math.floor(u.rentAmount * (1 + (rentMultiplier - 1) / p.units.length)) })),
              upgrades: p.upgrades.map(bup => bup.id === upgrade.id ? { ...bup, isApplied: true } : bup)
            };
          }
        }
        return p;
      });
      return { ...prev, cash: prev.cash - upgrade.cost, portfolio: updatedPortfolio };
    });

    setSelectedProperty(prev => {
      if (!prev || prev.id !== propertyId) return prev;
      if (upgrade.scope === 'unit' && unitId) {
        return {
          ...prev,
          condition: Math.min(100, prev.condition + Math.floor(upgrade.conditionBoost / prev.units.length)),
          units: prev.units.map(u => u.id === unitId ? { ...u, condition: Math.min(100, u.condition + upgrade.conditionBoost), rentAmount: Math.floor(u.rentAmount * rentMultiplier), upgrades: u.upgrades.map(sup => sup.id === upgrade.id ? { ...sup, isApplied: true } : sup) } : u),
          currentValue: prev.currentValue + valueAdd
        };
      } else {
        return {
          ...prev,
          condition: Math.min(100, prev.condition + upgrade.conditionBoost),
          currentValue: prev.currentValue + valueAdd,
          units: prev.units.map(u => ({ ...u, rentAmount: Math.floor(u.rentAmount * (1 + (rentMultiplier - 1) / prev.units.length)) })),
          upgrades: prev.upgrades.map(bup => bup.id === upgrade.id ? { ...bup, isApplied: true } : bup)
        };
      }
    });
    addNotification(`Applied ${upgrade.name}`, "success");
  };

  const getTimeLeft = () => {
    const diff = Math.max(0, state.nextMonthTimestamp - currentTime);
    return `${Math.floor(diff / 60000)}:${Math.floor((diff % 60000) / 1000).toString().padStart(2, '0')}`;
  };

  const getCapRate = (p: Property) => {
    const annualTaxes = (p.purchasePrice || p.basePrice) * TAX_RATE_ANNUAL;
    const monthlyInsurance = INSURANCE_MONTHLY[p.neighborhood];
    const monthlyGrossRent = p.units.reduce((acc, u) => acc + u.rentAmount, 0);
    const potentialNOI = (monthlyGrossRent * 12) - annualTaxes - (monthlyInsurance * 12);
    return (potentialNOI / (p.purchasePrice || p.basePrice)) * 100;
  };

  const getSortedProperties = (properties: Property[]) => {
    return [...properties].sort((a, b) => {
      let valA = 0; let valB = 0;
      switch (sortBy) {
        case 'price': valA = a.currentValue; valB = b.currentValue; break;
        case 'capRate': valA = getCapRate(a); valB = getCapRate(b); break;
        case 'condition': valA = a.condition; valB = b.condition; break;
        case 'unitRent': valA = a.units[0].rentAmount; valB = b.units[0].rentAmount; break;
      }
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });
  };

  const getProjections = (property: Property, overridePct?: number) => {
    const potentialRevenue = property.units.reduce((acc, u) => acc + u.rentAmount, 0);
    const estimatedTaxes = Math.floor((property.purchasePrice || property.basePrice) * TAX_RATE_ANNUAL / 12);
    const estimatedInsurance = INSURANCE_MONTHLY[property.neighborhood];
    if (property.isOwned) {
      const income = property.units.reduce((acc, u) => u.isRented ? acc + u.rentAmount : acc, 0);
      const mgmtFee = income * PROPERTY_MANAGEMENT_FEE_PCT;
      const maintenanceFee = income * MAINTENANCE_FEE_PCT;
      const totalExpenses = property.monthlyMortgagePayment + property.monthlyTaxes + property.monthlyInsurance + mgmtFee + maintenanceFee;
      return { 
        revenue: income, 
        expenses: totalExpenses, 
        net: income - totalExpenses, 
        isEstimate: false,
        breakdown: {
          mortgage: property.monthlyMortgagePayment,
          taxes: property.monthlyTaxes,
          insurance: property.monthlyInsurance,
          mgmt: mgmtFee,
          maintenance: maintenanceFee
        }
      };
    } else {
      const activePct = overridePct ?? DOWN_PAYMENT_MIN_PCT;
      const loanAmount = property.basePrice * (1 - activePct);
      const monthlyRate = MORTGAGE_INTEREST_RATE / 12;
      const estimatedMortgage = Math.floor(loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, MORTGAGE_TERM_MONTHS)) / (Math.pow(1 + monthlyRate, MORTGAGE_TERM_MONTHS) - 1));
      
      const mgmtFee = potentialRevenue * PROPERTY_MANAGEMENT_FEE_PCT;
      const maintenanceFee = potentialRevenue * MAINTENANCE_FEE_PCT;
      
      const totalExpenses = estimatedMortgage + estimatedTaxes + estimatedInsurance + mgmtFee + maintenanceFee;
      return { 
        revenue: potentialRevenue, 
        expenses: totalExpenses, 
        net: potentialRevenue - totalExpenses, 
        isEstimate: true,
        breakdown: { 
          mortgage: estimatedMortgage, 
          taxes: estimatedTaxes, 
          insurance: estimatedInsurance,
          mgmt: mgmtFee,
          maintenance: maintenanceFee
        }
      };
    }
  };

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadForm.consent) {
      addNotification("Please accept communications to proceed.", "warning");
      return;
    }
    const subject = encodeURIComponent('EstateTycoon Ai Lead');
    const body = encodeURIComponent(
      `EstateTycoon AI Lead Details:\n\n` +
      `Name: ${leadForm.name}\n` +
      `Email: ${leadForm.email}\n` +
      `Phone: ${leadForm.phone}\n` +
      `Interested Location: ${leadForm.location}\n` +
      `User Message: ${leadForm.message}\n\n` +
      `Accepts Calls/Texts/Emails: YES\n\n` +
      `In-Game Portfolio Summary:\n` +
      `Available Cash: $${state.cash.toLocaleString()}\n` +
      `Total Properties: ${state.portfolio.length}\n` +
      `Monthly Cash Flow: $${totalMonthlyCashFlow.toLocaleString()}`
    );
    // User requested to email ajbhuee@gmail.com for lead tracking
    window.location.href = `mailto:ajbhuee@gmail.com?subject=${subject}&body=${body}`;
    setIsLeadModalOpen(false);
    addNotification("Professional Realtor consultation initiated!", "success");
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-slate-50 overflow-hidden">
      <aside className="hidden lg:flex w-80 bg-slate-900 text-white flex-col p-8 flex-shrink-0 z-10 border-r border-white/5">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg"><i className="fa-solid fa-building-columns"></i></div>
          <h1 className="font-black text-xl uppercase tracking-tighter">EstateTycoon</h1>
        </div>
        <nav className="flex-1 space-y-2">
          <button onClick={() => setActiveTab('market')} className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl transition-all ${activeTab === 'market' ? 'bg-white/10 text-white shadow-inner' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}><i className="fa-solid fa-city"></i> Market</button>
          <button onClick={() => setActiveTab('portfolio')} className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl transition-all ${activeTab === 'portfolio' ? 'bg-white/10 text-white shadow-inner' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}><i className="fa-solid fa-chart-line"></i> Portfolio</button>
        </nav>

        {/* SIDEBAR REALTOR CONNECT CARD */}
        <div className="my-8 p-6 bg-white/5 rounded-3xl border border-white/10 space-y-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-sm shadow-lg"><i className="fa-solid fa-handshake"></i></div>
            <div>
              <p className="text-[10px] font-black uppercase text-blue-400 tracking-widest">Real World</p>
              <p className="text-xs font-bold text-white">Expert Consultation</p>
            </div>
          </div>
          <button 
            onClick={() => setIsLeadModalOpen(true)} 
            className="w-full bg-white text-slate-900 py-3 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all shadow-lg active:scale-95"
          >
            Connect with Realtor
          </button>
        </div>

        <div className="mt-auto">
          <div className="bg-white/5 p-6 rounded-[2rem] border border-white/10 mb-6 space-y-4">
            <div>
              <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Available Capital</p>
              <p className="text-2xl font-black text-white">${state.cash.toLocaleString()}</p>
            </div>
            <div className="pt-4 border-t border-white/10">
              <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Total Monthly Cash Flow</p>
              <div className="flex items-baseline gap-2">
                <p className={`text-2xl font-black ${totalMonthlyCashFlow >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {totalMonthlyCashFlow >= 0 ? '+' : ''}${totalMonthlyCashFlow.toLocaleString()}
                </p>
                <span className="text-[10px] text-slate-500 font-bold uppercase">/mo</span>
              </div>
            </div>
          </div>
          <button onClick={processMonthEnd} className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl uppercase text-[10px] flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors shadow-lg active:scale-95">
            Month {state.month} | {getTimeLeft()} Next
          </button>
        </div>
      </aside>

      <main className="flex-1 h-full overflow-y-auto p-4 lg:p-12 pb-32 lg:pb-12 scroll-smooth">
        {activeTab === 'menu' ? (
          <div className="max-w-3xl mx-auto space-y-12 py-10 animate-fade-in">
            <header className="text-center space-y-4">
               <h2 className="text-5xl font-black text-slate-900 tracking-tighter">COMMAND CENTER</h2>
               <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Portfolio Analysis & Market Forecasts</p>
            </header>

            <Disclaimer />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-6">
                 <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Global Financials</h4>
                 <div className="space-y-1">
                   <p className="text-sm font-bold text-slate-400 uppercase">Net Liquidity</p>
                   <p className="text-4xl font-black text-slate-900">${state.cash.toLocaleString()}</p>
                 </div>
                 <div className="space-y-1">
                   <p className="text-sm font-bold text-slate-400 uppercase">Monthly Yield</p>
                   <p className={`text-3xl font-black ${totalMonthlyCashFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                     {totalMonthlyCashFlow >= 0 ? '+' : ''}${totalMonthlyCashFlow.toLocaleString()}
                   </p>
                 </div>
              </div>
              <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-xl space-y-6 flex flex-col justify-between">
                 <div>
                   <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Operations</h4>
                   <p className="text-2xl font-black mb-1">Month {state.month}</p>
                   <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">{getTimeLeft()} until market refresh</p>
                 </div>
                 <div className="space-y-3">
                   <button onClick={processMonthEnd} className="w-full bg-blue-600 py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-blue-700 transition-all active:scale-95 shadow-lg flex items-center justify-center gap-2">
                      <i className="fa-solid fa-forward"></i> Next Cycle
                   </button>
                 </div>
              </div>
            </div>

            {/* REAL WORLD INVESTMENT CARD */}
            <div className="bg-white p-10 rounded-[2.5rem] shadow-sm border-2 border-blue-500/10 flex flex-col items-center text-center space-y-6 animate-fade-in relative overflow-hidden">
               <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none">
                 <i className="fa-solid fa-earth-americas text-[120px]"></i>
               </div>
               <div className="w-20 h-20 bg-blue-600 text-white rounded-[2rem] flex items-center justify-center shadow-2xl text-3xl mb-2">
                  <i className="fa-solid fa-handshake"></i>
               </div>
               <div className="space-y-2">
                  <h4 className="text-3xl font-black text-slate-900 tracking-tighter">Ready to invest in real life?</h4>
                  <p className="text-slate-500 font-bold max-w-lg leading-relaxed">
                    Transition your digital strategy into the real California property market. Get professional consultation from local experts to start your real-world portfolio.
                  </p>
               </div>
               <button 
                  onClick={() => setIsLeadModalOpen(true)} 
                  className="bg-slate-900 text-white px-12 py-5 rounded-[2rem] font-black uppercase text-sm tracking-widest hover:bg-slate-800 transition-all active:scale-95 shadow-xl flex items-center gap-3"
               >
                  Connect with a Realtor
               </button>
            </div>

            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100">
               <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 text-center">Recent Activity</h4>
               <div className="space-y-4">
                 {state.notifications.length > 0 ? state.notifications.map(n => (
                   <div key={n.id} className="flex gap-4 items-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
                     <div className={`w-2 h-2 rounded-full ${n.type === 'success' ? 'bg-green-500' : n.type === 'error' ? 'bg-red-500' : 'bg-blue-500'}`} />
                     <p className="text-xs font-bold text-slate-700 flex-1">{n.message}</p>
                   </div>
                 )) : (
                   <p className="text-center text-slate-400 text-xs font-bold uppercase tracking-widest py-10">No recent logs.</p>
                 )}
               </div>
            </div>
          </div>
        ) : (
          <>
            <header className="mb-8 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
              <div><h2 className="text-2xl lg:text-4xl font-black text-slate-900 tracking-tight capitalize">{activeTab}</h2></div>
              {activeTab === 'market' && (
                <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
                  <span className="text-[10px] font-black uppercase text-slate-400 px-2">Sort by:</span>
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortType)} className="text-[10px] font-bold uppercase tracking-widest bg-slate-50 border-none rounded-xl px-3 py-1.5 outline-none focus:ring-2 focus:ring-blue-500/20">
                    <option value="price">Price</option>
                    <option value="capRate">Cap Rate</option>
                    <option value="condition">Condition</option>
                    <option value="unitRent">Unit Rent</option>
                  </select>
                  <button onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')} className="w-8 h-8 flex items-center justify-center bg-slate-900 text-white rounded-xl active:scale-95 transition-all shadow-sm">
                    <i className={`fa-solid fa-arrow-${sortOrder === 'asc' ? 'up' : 'down'}-wide-short text-[10px]`}></i>
                  </button>
                </div>
              )}
            </header>

            <Disclaimer />

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {getSortedProperties(activeTab === 'market' ? state.market : state.portfolio).map(p => (
                <PropertyCard 
                  key={p.id} 
                  property={p} 
                  actionLabel={activeTab === 'market' ? "Evaluate Asset" : "Manage Asset"} 
                  onAction={() => openPropertyModal(p)} 
                />
              ))}
            </div>

            {activeTab === 'portfolio' && state.portfolio.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center opacity-50">
                <i className="fa-solid fa-house-chimney-crack text-6xl text-slate-300 mb-6"></i>
                <h3 className="text-xl font-black text-slate-400">Portfolio Empty.</h3>
                <button onClick={() => setActiveTab('market')} className="mt-8 px-8 py-3 bg-slate-900 text-white font-black rounded-2xl uppercase text-[10px] tracking-widest">Go to Market</button>
              </div>
            )}
          </>
        )}
      </main>

      {/* REALTOR LEAD MODAL */}
      {isLeadModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/90 backdrop-blur-md p-4">
          <div className="absolute inset-0" onClick={() => setIsLeadModalOpen(false)}></div>
          <div className="bg-white w-full max-w-lg rounded-[3rem] shadow-2xl p-6 lg:p-10 relative animate-fade-in overflow-y-auto max-h-[95vh]">
             <header className="mb-6 p-6 bg-slate-50 rounded-3xl border border-slate-100 flex flex-col md:flex-row items-center gap-6">
               <div className="w-24 h-24 bg-blue-600 text-white rounded-[2rem] flex items-center justify-center shadow-xl text-4xl shrink-0">
                 <i className="fa-solid fa-user-tie"></i>
               </div>
               <div className="text-center md:text-left">
                 <h3 className="text-2xl font-black text-slate-900 tracking-tight">AJ Bhuee</h3>
                 <p className="text-blue-600 text-[10px] font-black uppercase tracking-widest">DRE#: 01906247</p>
                 <p className="text-slate-500 text-sm font-bold uppercase tracking-tight mt-1">Watson Realty</p>
                 <p className="text-slate-400 text-[11px] font-bold mt-1">ajbhuee@watsonrealty.com</p>
               </div>
             </header>

             <div className="mb-8 px-2">
                <h4 className="text-2xl font-black text-slate-900 tracking-tighter mb-2">Ready to invest in real life?</h4>
                <p className="text-slate-500 text-sm font-medium leading-relaxed">
                  Transition your digital strategy into the real California property market. Get professional consultation from local experts to start your real-world portfolio.
                </p>
             </div>

             <form onSubmit={handleLeadSubmit} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Name</label>
                    <input 
                      required type="text" placeholder="Your Name" 
                      className="w-full bg-slate-50 border border-slate-200 px-5 py-3.5 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-bold"
                      value={leadForm.name}
                      onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Phone</label>
                    <input 
                      required type="tel" placeholder="(555) 000-0000" 
                      className="w-full bg-slate-50 border border-slate-200 px-5 py-3.5 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-bold"
                      value={leadForm.phone}
                      onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Email</label>
                  <input 
                    required type="email" placeholder="email@example.com" 
                    className="w-full bg-slate-50 border border-slate-200 px-5 py-3.5 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-bold"
                    value={leadForm.email}
                    onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Interested State & City</label>
                  <input 
                    required type="text" placeholder="e.g. California, Bakersfield" 
                    className="w-full bg-slate-50 border border-slate-200 px-5 py-3.5 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-bold"
                    value={leadForm.location}
                    onChange={(e) => setLeadForm({ ...leadForm, location: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Message</label>
                  <textarea 
                    rows={3} placeholder="Tell me about your investment goals..." 
                    className="w-full bg-slate-50 border border-slate-200 px-5 py-3.5 rounded-2xl outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-bold resize-none"
                    value={leadForm.message}
                    onChange={(e) => setLeadForm({ ...leadForm, message: e.target.value })}
                  />
                </div>

                <div className="p-5 bg-blue-50/50 rounded-2xl border border-blue-100/50">
                  <button 
                    type="button"
                    onClick={() => setLeadForm(prev => ({ ...prev, consent: !prev.consent }))}
                    className={`flex items-start gap-4 text-left transition-all group`}
                  >
                    <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${leadForm.consent ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`}>
                      {leadForm.consent && <i className="fa-solid fa-check text-xs"></i>}
                    </div>
                    <p className="text-[11px] font-bold text-slate-600 leading-relaxed">
                      I agree to accept calls, texts, and emails from AJ Bhuee (Watson Realty) regarding real estate investment opportunities. Standard message and data rates may apply.
                    </p>
                  </button>
                </div>

                <button 
                  type="submit" 
                  disabled={!leadForm.consent}
                  className="w-full bg-slate-900 text-white font-black py-5 rounded-3xl shadow-xl hover:bg-slate-800 transition-all active:scale-95 uppercase tracking-widest text-xs mt-2 disabled:bg-slate-300 disabled:shadow-none"
                >
                  Confirm and Connect
                </button>
             </form>
             <button onClick={() => setIsLeadModalOpen(false)} className="w-full mt-6 text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600">Close Window</button>
          </div>
        </div>
      )}

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 h-24 flex items-stretch justify-between z-40 shadow-[0_-10px_30px_rgba(0,0,0,0.05)]">
        <button onClick={() => setActiveTab('market')} className={`flex-1 flex flex-col items-center justify-center gap-1.5 transition-all ${activeTab === 'market' ? 'text-blue-600 bg-blue-50/50' : 'text-slate-400'}`}>
          <i className="fa-solid fa-store text-lg"></i>
          <span className="text-[9px] font-black uppercase tracking-widest">Market</span>
        </button>
        <button onClick={() => setActiveTab('portfolio')} className={`flex-1 flex flex-col items-center justify-center gap-1.5 transition-all ${activeTab === 'portfolio' ? 'text-blue-600 bg-blue-50/50' : 'text-slate-400'}`}>
          <i className="fa-solid fa-house-user text-lg"></i>
          <span className="text-[9px] font-black uppercase tracking-widest">Assets</span>
        </button>
        
        <button 
          onClick={() => setActiveTab('menu')} 
          className={`flex-[2] flex items-center gap-4 px-6 border-x border-slate-100 transition-all ${activeTab === 'menu' ? 'bg-slate-900 text-white' : 'bg-white text-slate-900 active:bg-slate-50'}`}
        >
          <div className="flex flex-col items-start">
            <span className={`text-[8px] font-black uppercase tracking-widest ${activeTab === 'menu' ? 'text-slate-400' : 'text-blue-600'}`}>Capital</span>
            <span className="text-sm font-black">${state.cash.toLocaleString()}</span>
          </div>
          <div className="w-px h-8 bg-slate-200/20" />
          <div className="flex flex-col items-start">
            <span className={`text-[8px] font-black uppercase tracking-widest ${activeTab === 'menu' ? 'text-slate-400' : 'text-slate-500'}`}>Cash Flow</span>
            <span className={`text-sm font-black ${totalMonthlyCashFlow >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {totalMonthlyCashFlow >= 0 ? '+' : ''}${totalMonthlyCashFlow.toLocaleString()}
            </span>
          </div>
        </button>
      </nav>

      {selectedProperty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/90 backdrop-blur-lg p-0 lg:p-10">
          <div className="absolute inset-0" onClick={() => setSelectedProperty(null)}></div>
          <div className="bg-white w-full h-full lg:h-auto lg:max-h-[90vh] lg:max-w-7xl lg:rounded-[3rem] shadow-2xl overflow-hidden flex flex-col relative animate-fade-in z-50">
            <div className="flex justify-between items-center p-6 lg:px-12 lg:py-8 border-b border-slate-100 bg-white sticky top-0 z-[60] shadow-sm">
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">{selectedProperty.type} - {selectedProperty.neighborhood}</span>
                <h3 className="text-xl lg:text-3xl font-black text-slate-900">{selectedProperty.name}</h3>
              </div>
              <button onClick={() => setSelectedProperty(null)} className="bg-slate-100 text-slate-900 w-12 h-12 rounded-full flex items-center justify-center hover:bg-slate-200 transition-colors shadow-sm active:scale-95"><i className="fa-solid fa-xmark text-xl"></i></button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="flex flex-col lg:flex-row">
                <div className="w-full lg:w-5/12 bg-slate-50 p-6 lg:p-12 space-y-8">
                  <div className="rounded-[2.5rem] overflow-hidden shadow-2xl h-64 lg:h-80"><img src={selectedProperty.image} className="w-full h-full object-cover" /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm"><p className="text-[10px] text-slate-400 font-bold uppercase">Current Value</p><p className="text-2xl font-black text-slate-900">${selectedProperty.currentValue.toLocaleString()}</p></div>
                    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm"><p className="text-[10px] text-slate-400 font-bold uppercase">Condition</p><p className="text-2xl font-black text-slate-900">{selectedProperty.condition}%</p></div>
                  </div>
                  {(() => {
                    const stats = getProjections(selectedProperty, !selectedProperty.isOwned ? downPaymentPct : undefined);
                    return (
                      <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-xl">
                        <div className="flex justify-between items-center mb-6">
                          <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{stats.isEstimate ? 'Pro-Forma Summary' : 'Operating Cash Flow'}</h4>
                          <span className="text-[8px] bg-blue-600 text-white px-2 py-0.5 rounded-full font-black uppercase">{stats.isEstimate ? 'Estimated' : 'Live'}</span>
                        </div>
                        <div className="space-y-4">
                          <div className="flex justify-between text-sm"><span className="text-slate-400">Monthly Rent</span><span className="font-bold text-green-400">+${stats.revenue.toLocaleString()}</span></div>
                          
                          <div className="pl-4 space-y-2 border-l border-slate-800">
                             <div className="flex justify-between text-[11px] text-slate-500"><span>Mortgage (P&I)</span><span>-${stats.breakdown.mortgage.toLocaleString()}</span></div>
                             <div className="flex justify-between text-[11px] text-slate-500"><span>Taxes & Insurance</span><span>-${(stats.breakdown.taxes + stats.breakdown.insurance).toLocaleString()}</span></div>
                             <div className="flex justify-between text-[11px] text-blue-400/80"><span>Management (5%)</span><span>-${Math.floor(stats.breakdown.mgmt).toLocaleString()}</span></div>
                             <div className="flex justify-between text-[11px] text-amber-400/80"><span>Maintenance (1%)</span><span>-${Math.floor(stats.breakdown.maintenance).toLocaleString()}</span></div>
                          </div>

                          <div className="pt-4 border-t border-slate-800 flex justify-between items-end"><span className="font-black uppercase text-[10px]">Net Cash Flow</span><span className={`text-3xl font-black ${stats.net >= 0 ? 'text-blue-400' : 'text-red-400'}`}>${Math.floor(stats.net).toLocaleString()}</span></div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="flex-1 p-6 lg:p-12 space-y-12 bg-white">
                  {!selectedProperty.isOwned ? (
                    <div className="space-y-10 animate-fade-in">
                      <h4 className="text-2xl font-black text-slate-900">Acquisition Terms</h4>
                      <div className="p-8 rounded-[2.5rem] border-4 border-blue-500 bg-blue-50/50">
                        <div className="space-y-6">
                          <div className="flex justify-between items-end">
                            <div>
                              <p className="text-[10px] font-black text-blue-600 uppercase">Down Payment</p>
                              <p className="text-3xl font-black text-slate-900">{Math.round(downPaymentPct * 100)}%</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] font-black text-slate-400 uppercase">Cash Required</p>
                              <p className={`text-xl font-black ${state.cash < selectedProperty.basePrice * downPaymentPct ? 'text-red-600' : 'text-slate-900'}`}>
                                ${(selectedProperty.basePrice * downPaymentPct).toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <input 
                            type="range" min="20" max="100" step="5" 
                            value={downPaymentPct * 100} 
                            onChange={(e) => setDownPaymentPct(parseInt(e.target.value) / 100)}
                            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                          />
                        </div>
                        <div className="mt-8">
                          {state.cash >= selectedProperty.basePrice * downPaymentPct ? (
                            <button onClick={() => buyProperty(selectedProperty, downPaymentPct)} className="w-full bg-blue-600 text-white font-black py-5 rounded-3xl shadow-xl text-lg hover:bg-blue-700 transition-all active:scale-95">
                              {downPaymentPct === 1 ? 'Purchase All-Cash' : 'Submit Offer'}
                            </button>
                          ) : (
                            <div className="w-full bg-slate-200 text-slate-500 font-black py-5 rounded-3xl text-center text-lg cursor-not-allowed">
                               Insufficient Funds
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-12 animate-fade-in pb-12">
                      <div className="bg-red-50 p-8 rounded-[2.5rem] border border-red-100 flex flex-col sm:flex-row gap-6 justify-between items-center">
                        <div className="text-center sm:text-left flex-1">
                          <h4 className="text-2xl font-black text-red-900 uppercase tracking-tighter">Exit Strategy</h4>
                          <div className="mt-2 space-y-1">
                            <div className="flex justify-between text-xs font-bold text-slate-500"><span>Original Purchase Price</span><span>${selectedProperty.purchasePrice?.toLocaleString()}</span></div>
                            <div className="flex justify-between text-xs font-bold text-slate-500"><span>Hold Duration</span><span>{state.month - (selectedProperty.purchaseMonth || state.month)} Months</span></div>
                            <div className="flex justify-between text-xs font-bold text-red-700 mt-2"><span>Current Market Valuation</span><span>${selectedProperty.currentValue.toLocaleString()}</span></div>
                            <div className="flex justify-between text-xs font-bold text-red-700"><span>Remaining Loan Balance</span><span>-${selectedProperty.loanBalance.toLocaleString()}</span></div>
                            <div className="flex justify-between text-sm font-black text-red-900 pt-1 border-t border-red-200 mt-1"><span>Estimated Net Proceeds</span><span>${(selectedProperty.currentValue - selectedProperty.loanBalance).toLocaleString()}</span></div>
                          </div>
                        </div>
                        <button onClick={() => sellProperty(selectedProperty)} className="bg-red-600 text-white font-black px-12 py-4 rounded-2xl hover:bg-red-700 transition-all active:scale-95 shadow-lg whitespace-nowrap">Execute Sell Order</button>
                      </div>

                      <div className="bg-slate-50 rounded-[2.5rem] p-8">
                        <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Units & Leasing</h5>
                        <div className="flex gap-2 overflow-x-auto pb-6 scrollbar-hide">
                          {selectedProperty.units.map(unit => (
                            <button 
                              key={unit.id} 
                              onClick={() => {setActiveUnitId(unit.id);}} 
                              className={`px-6 py-3 rounded-2xl text-xs font-black uppercase transition-all whitespace-nowrap ${activeUnitId === unit.id ? 'bg-slate-900 text-white shadow-lg' : 'bg-white text-slate-400 border border-slate-200 hover:border-slate-400'}`}
                            >
                              {unit.name} {unit.isRented ? '●' : '○'}
                            </button>
                          ))}
                        </div>

                        {activeUnitId && selectedProperty.units.find(u => u.id === activeUnitId) && (
                          <div className="space-y-8 pt-4">
                            {selectedProperty.units.filter(u => u.id === activeUnitId).map(unit => (
                              <div key={unit.id} className="space-y-8 animate-fade-in">
                                <div className="flex justify-between items-center bg-white p-6 rounded-3xl border border-slate-200">
                                  <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Unit Rent</p>
                                    <p className="text-2xl font-black text-slate-900">${unit.rentAmount.toLocaleString()}/mo</p>
                                  </div>
                                  <button onClick={() => toggleUnitRent(selectedProperty.id, unit.id)} className={`px-8 py-3 rounded-2xl text-[10px] font-black uppercase shadow-lg transition-all ${unit.isRented ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-green-600 text-white hover:bg-green-700'}`}>
                                    {unit.isRented ? 'Evict / Renovate' : 'List Unit'}
                                  </button>
                                </div>
                                
                                <div className="space-y-4">
                                  <h6 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Renovations</h6>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {unit.upgrades.map(u => (
                                      <div key={u.id} className={`p-5 rounded-2xl border transition-all flex flex-col justify-between ${u.isApplied ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200 hover:border-slate-400'}`}>
                                        <div>
                                          <p className="text-sm font-bold text-slate-900">{u.name}</p>
                                          <p className="text-[10px] text-slate-500 mt-1">{u.description}</p>
                                          <div className="flex gap-2 mt-2">
                                            <span className="text-[9px] font-black text-blue-600 uppercase">ROI: {u.valueBoost}x</span>
                                          </div>
                                        </div>
                                        <div className="mt-6">
                                          {!u.isApplied ? (
                                            <button 
                                              onClick={() => applyUpgrade(selectedProperty.id, u, unit.id)} 
                                              disabled={state.cash < u.cost || unit.isRented} 
                                              className="w-full bg-slate-900 text-white text-[10px] font-black py-2.5 rounded-xl disabled:bg-slate-200 shadow-sm transition-all hover:bg-slate-800 active:scale-95"
                                            >
                                              {unit.isRented ? 'Must Be Vacant' : `Renovate $${u.cost.toLocaleString()}`}
                                            </button>
                                          ) : (
                                            <div className="text-[10px] font-bold text-green-600 uppercase flex items-center gap-1"><i className="fa-solid fa-circle-check"></i> Upgrade Active</div>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-6">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Building Improvements</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {selectedProperty.upgrades.map(u => (
                            <div key={u.id} className={`p-6 rounded-3xl border transition-all flex flex-col items-center text-center ${u.isApplied ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'}`}>
                              <p className="text-sm font-bold text-slate-900 mb-1">{u.name}</p>
                              <p className="text-[10px] text-slate-500 mb-4 h-10 overflow-hidden">{u.description}</p>
                              <p className="text-[9px] font-black text-blue-600 uppercase mb-4">ROI: {u.valueBoost}x</p>
                              {u.isApplied ? (
                                <div className="mt-auto text-[10px] font-bold text-green-600 uppercase"><i className="fa-solid fa-circle-check"></i> Installed</div>
                              ) : (
                                <button onClick={() => applyUpgrade(selectedProperty.id, u)} disabled={state.cash < u.cost} className="w-full bg-slate-900 text-white text-[10px] font-black py-3 rounded-2xl disabled:bg-slate-200 shadow-md transition-all hover:bg-slate-800 active:scale-95 mt-auto">
                                  Invest ${u.cost.toLocaleString()}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;