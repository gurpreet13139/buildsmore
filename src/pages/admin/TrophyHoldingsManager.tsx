import React, { useState } from 'react';
import { Property } from '../../types/property';
import { storage } from '../../services/storage';
import { useCurrency } from '../../context/CurrencyContext';
import { getPrimaryPropertyImage } from '../../utils/propertyImages';
import { 
  Trophy, 
  ArrowUp, 
  ArrowDown, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Eye, 
  Search,
  Sparkles,
  Building2,
  ExternalLink,
  AlertCircle
} from 'lucide-react';

interface TrophyHoldingsManagerProps {
  properties: Property[];
  onRefreshProperties: () => void;
  onViewProperty: (property: Property) => void;
}

export const TrophyHoldingsManager: React.FC<TrophyHoldingsManagerProps> = ({
  properties,
  onRefreshProperties,
  onViewProperty,
}) => {
  const { formatPrice } = useCurrency();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Current trophy properties in order
  const trophyProperties = storage.getTrophyHoldings();
  const trophyIds = trophyProperties.map(p => p.id);

  // Available properties not yet in trophy holdings
  const availableProperties = properties
    .filter(p => !trophyIds.includes(p.id) && p.status === 'Published')
    .filter(p => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const newIds = [...trophyIds];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newIds.length) return;

    const temp = newIds[index];
    newIds[index] = newIds[targetIndex];
    newIds[targetIndex] = temp;

    setErrorMessage('');
    try {
      await storage.updateTrophyHoldings(newIds);
      onRefreshProperties();
      showToast('Trophy Holdings display order updated.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update Trophy Holdings order.');
    }
  };

  const handleAdd = async (propertyId: string) => {
    const newIds = [...trophyIds, propertyId];
    setErrorMessage('');
    try {
      await storage.updateTrophyHoldings(newIds);
      onRefreshProperties();
      showToast('Property added to Trophy Holdings.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to add property to Trophy Holdings.');
    }
  };

  const handleRemove = async (propertyId: string) => {
    const newIds = trophyIds.filter(id => id !== propertyId);
    setErrorMessage('');
    try {
      await storage.updateTrophyHoldings(newIds);
      onRefreshProperties();
      showToast('Property removed from Trophy Holdings.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to remove property from Trophy Holdings.');
    }
  };

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3000);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#DC1F26]" />
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0D2558]">
              Trophy Holdings of the Season
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-xl leading-relaxed">
            Control the marquee properties showcased prominently on the homepage. Rearrange, add, or remove assets. Changes update instantly across all guest viewports.
          </p>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 px-3.5 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-[#DC1F26] text-xs font-medium rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage('')}
            className="text-[#DC1F26] hover:text-[#B91C1C] font-bold uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Col (7 cols): Active Trophy Holdings in Display Order */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-xs font-bold uppercase text-[#0D2558] tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#DC1F26]" />
              <span>Active Marquee Showcase ({trophyProperties.length})</span>
            </h3>
            <span className="text-[11px] text-slate-500">
              Displayed on Homepage in Top-to-Bottom Order
            </span>
          </div>

          {trophyProperties.length === 0 ? (
            <div className="p-8 text-center bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs text-slate-500">
              No properties selected for Trophy Holdings yet. Add properties from the list on the right.
            </div>
          ) : (
            <div className="space-y-2.5">
              {trophyProperties.map((prop, idx) => (
                <div
                  key={prop.id}
                  className="bg-[#F7F9FC] border border-slate-200 hover:border-[#163B8C]/50 hover:bg-white p-3.5 rounded-xl flex items-center justify-between gap-4 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 flex items-center justify-center bg-[#0D2558] text-white rounded-lg text-xs font-bold shrink-0 tabular-nums">
                      {idx + 1}
                    </span>

                    <img
                      src={getPrimaryPropertyImage(prop).url}
                      alt={prop.title}
                      className="w-16 h-12 rounded-lg object-cover bg-slate-200 border border-slate-200 shrink-0"
                    />

                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-[#163B8C] block">
                        {prop.category} · {prop.city}
                      </span>
                      <h4 className="text-sm font-bold text-[#0D2558] truncate group-hover:text-[#DC1F26] transition-colors">
                        {prop.title}
                      </h4>
                      <span className="text-xs text-slate-600 font-semibold tabular-nums">
                        {formatPrice(prop.price, prop.currency)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleMove(idx, 'up')}
                      disabled={idx === 0}
                      className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-[#0D2558] hover:border-[#0D2558] disabled:opacity-30 rounded-lg cursor-pointer disabled:cursor-not-allowed transition-colors"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleMove(idx, 'down')}
                      disabled={idx === trophyProperties.length - 1}
                      className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-[#0D2558] hover:border-[#0D2558] disabled:opacity-30 rounded-lg cursor-pointer disabled:cursor-not-allowed transition-colors"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onViewProperty(prop)}
                      className="p-1.5 bg-white border border-slate-200 text-[#163B8C] hover:bg-[#0D2558] hover:text-white hover:border-[#0D2558] rounded-lg cursor-pointer ml-1 transition-colors"
                      title="View Detail Page"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleRemove(prop.id)}
                      className="p-1.5 bg-red-50 border border-red-200 text-[#DC1F26] hover:bg-[#DC1F26] hover:text-white rounded-lg cursor-pointer transition-colors"
                      title="Remove from Trophy Holdings"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Col (5 cols): Add Properties to Trophy Holdings */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-xs font-bold uppercase text-[#0D2558] tracking-wider">
              Add Published Property
            </h3>
            <span className="text-xs font-semibold text-[#163B8C]">
              {availableProperties.length} Available
            </span>
          </div>

          {/* Search Filter */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title, city, category..."
              className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl pl-9 pr-3 py-2 text-xs text-[#0D2558] placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {availableProperties.length === 0 ? (
              <div className="p-6 text-center bg-[#F7F9FC] border border-slate-200 rounded-xl text-xs text-slate-500">
                No additional published properties match criteria.
              </div>
            ) : (
              availableProperties.map(prop => (
                <div
                  key={prop.id}
                  className="bg-[#F7F9FC] border border-slate-200 hover:border-[#163B8C]/40 hover:bg-white p-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getPrimaryPropertyImage(prop).url}
                      alt={prop.title}
                      className="w-12 h-10 rounded-lg object-cover bg-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <h5 className="text-xs font-bold text-[#0D2558] truncate">
                        {prop.title}
                      </h5>
                      <span className="text-[11px] text-slate-500 block">
                        {prop.city} · {formatPrice(prop.price, prop.currency)}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleAdd(prop.id)}
                    className="px-3 py-1.5 bg-[#0D2558] hover:bg-[#DC1F26] text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
