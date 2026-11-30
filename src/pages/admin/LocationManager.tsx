import React, { useState } from 'react';
import { ManagedLocation, Property } from '../../types/property';
import { storage } from '../../services/storage';
import { 
  MapPin, 
  Plus, 
  Edit3, 
  Trash2, 
  Check, 
  X, 
  Search, 
  Building2, 
  Sparkles,
  ArrowUp,
  ArrowDown,
  Globe,
  Tag,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

interface LocationManagerProps {
  properties: Property[];
  onRefreshProperties: () => void;
}

export const LocationManager: React.FC<LocationManagerProps> = ({
  properties,
  onRefreshProperties,
}) => {
  const [locations, setLocations] = useState<ManagedLocation[]>(() => storage.getLocations(false));
  const [searchQuery, setSearchQuery] = useState('');
  const [editingLocation, setEditingLocation] = useState<ManagedLocation | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);

  // Form State
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formStateRegion, setFormStateRegion] = useState('');
  const [formCountry, setFormCountry] = useState('India');
  const [formAliasesText, setFormAliasesText] = useState('');
  const [formDisplayOrder, setFormDisplayOrder] = useState<number>(0);
  const [formIsActive, setFormIsActive] = useState(true);

  const refreshLocations = () => {
    const list = storage.getLocations(false);
    setLocations(list);
  };

  const handleStartCreate = () => {
    setEditingLocation(null);
    setFormName('');
    setFormSlug('');
    setFormStateRegion('Punjab / Tricity');
    setFormCountry('India');
    setFormAliasesText('');
    setFormDisplayOrder(locations.length + 1);
    setFormIsActive(true);
    setIsCreating(true);
  };

  const handleStartEdit = (loc: ManagedLocation) => {
    setEditingLocation(loc);
    setFormName(loc.name);
    setFormSlug(loc.slug);
    setFormStateRegion(loc.stateRegion || '');
    setFormCountry(loc.country || 'India');
    setFormAliasesText(loc.aliases ? loc.aliases.join(', ') : '');
    setFormDisplayOrder(loc.displayOrder || 1);
    setFormIsActive(loc.isActive);
    setIsCreating(false);
  };

  const handleCancelForm = () => {
    setIsCreating(false);
    setEditingLocation(null);
  };

  const handleGenerateSlug = () => {
    const generated = formName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
    setFormSlug(generated || `loc-${Date.now()}`);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const aliases = formAliasesText
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);

    const slug = (formSlug.trim() || formName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')) || `loc-${Date.now()}`;

    const locationToSave: ManagedLocation = {
      id: editingLocation?.id || `loc-${Date.now()}`,
      name: formName.trim(),
      slug,
      stateRegion: formStateRegion.trim() || undefined,
      country: formCountry.trim() || 'India',
      aliases,
      displayOrder: Number(formDisplayOrder) || 1,
      isActive: formIsActive,
      createdAt: editingLocation?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setSaving(true);
    setErrorMessage('');
    try {
      await storage.saveLocationAsync(locationToSave);
      refreshLocations();
      onRefreshProperties();
      setIsCreating(false);
      setEditingLocation(null);
      setStatusMessage(`Location "${locationToSave.name}" successfully saved.`);
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save location.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLocation = async (loc: ManagedLocation) => {
    const count = loc.propertyCount || 0;
    const confirmText = count > 0
      ? `Location "${loc.name}" currently has ${count} assigned properties. Are you sure you want to delete it from managed locations? (Properties will not be deleted)`
      : `Delete location "${loc.name}" permanently?`;

    if (window.confirm(confirmText)) {
      setErrorMessage('');
      try {
        await storage.deleteLocationAsync(loc.id);
        refreshLocations();
        onRefreshProperties();
        setStatusMessage(`Location "${loc.name}" deleted.`);
        setTimeout(() => setStatusMessage(''), 3000);
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to delete location.');
      }
    }
  };

  const handleToggleActive = async (loc: ManagedLocation) => {
    setErrorMessage('');
    try {
      await storage.saveLocationAsync({
        ...loc,
        isActive: !loc.isActive,
      });
      refreshLocations();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update location visibility.');
    }
  };

  const handleMoveOrder = async (loc: ManagedLocation, direction: 'up' | 'down') => {
    const sorted = [...locations].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    const currentIndex = sorted.findIndex(l => l.id === loc.id);
    if (currentIndex === -1) return;

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    const target = sorted[targetIndex];
    const currentOrder = loc.displayOrder || currentIndex + 1;
    const targetOrder = target.displayOrder || targetIndex + 1;

    setErrorMessage('');
    try {
      await storage.saveLocationAsync({ ...loc, displayOrder: targetOrder });
      await storage.saveLocationAsync({ ...target, displayOrder: currentOrder });
      refreshLocations();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reorder locations.');
    }
  };

  const filteredLocations = locations.filter(loc => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      loc.name.toLowerCase().includes(q) ||
      loc.slug.toLowerCase().includes(q) ||
      (loc.stateRegion && loc.stateRegion.toLowerCase().includes(q)) ||
      (loc.country && loc.country.toLowerCase().includes(q)) ||
      (loc.aliases && loc.aliases.some(a => a.includes(q)))
    );
  });

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 bg-white border border-slate-200 rounded-2xl shadow-xs">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#DC1F26] block mb-1">
            Global Geographic Master
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0D2558] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#163B8C]" />
            Dynamic Location Management
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-xl leading-relaxed">
            Create, edit, and organize unlimited locations and micro-markets without hardcoded limits.
            Locations automatically populate property dropdowns, public navigation tabs, and WordPress matching.
          </p>
        </div>

        <button
          onClick={handleStartCreate}
          className="px-4 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm shadow-[#DC1F26]/20 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Location</span>
        </button>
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

      {statusMessage && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Add / Edit Form Card */}
      {(isCreating || editingLocation) && (
        <div className="p-6 bg-white border-2 border-[#163B8C]/25 rounded-2xl shadow-md space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-lg font-bold text-[#0D2558] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#DC1F26]" />
              {isCreating ? 'Register New Location' : `Edit Location: ${editingLocation?.name}`}
            </h3>
            <button
              onClick={handleCancelForm}
              className="text-slate-400 hover:text-[#DC1F26] p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveForm} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-6">
                <label className="text-[11px] font-bold text-slate-600 uppercase block mb-1.5">
                  Location / City Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Chandigarh / Mohali / New Chandigarh"
                  className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0D2558] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-6">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold text-slate-600 uppercase block">
                    URL Slug *
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateSlug}
                    className="text-[11px] font-bold text-[#163B8C] hover:text-[#DC1F26] flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> Auto-Fill
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                  placeholder="chandigarh"
                  className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="text-[11px] font-bold text-slate-600 uppercase block mb-1.5">
                  State / Region
                </label>
                <input
                  type="text"
                  value={formStateRegion}
                  onChange={(e) => setFormStateRegion(e.target.value)}
                  placeholder="e.g. Punjab / Tricity"
                  className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 uppercase block mb-1.5">
                  Country
                </label>
                <input
                  type="text"
                  value={formCountry}
                  onChange={(e) => setFormCountry(e.target.value)}
                  placeholder="India"
                  className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 uppercase block mb-1.5">
                  Display Order
                </label>
                <input
                  type="number"
                  value={formDisplayOrder}
                  onChange={(e) => setFormDisplayOrder(Number(e.target.value))}
                  placeholder="1"
                  className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] font-semibold tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold text-slate-600 uppercase block">
                  Aliases &amp; Key Sub-Localities (Comma Separated)
                </label>
                <span className="text-[11px] text-slate-400">
                  Used for smart auto-matching WordPress &amp; listings
                </span>
              </div>
              <input
                type="text"
                value={formAliasesText}
                onChange={(e) => setFormAliasesText(e.target.value)}
                placeholder="e.g. chd, sukhna, sector 8, sector 9, sector 5, tricity"
                className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="accent-[#0D2558] rounded w-4 h-4"
                />
                <span className="text-[#0D2558] font-semibold text-xs">Active (Show as tab on Homepage and Catalog pages)</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelForm}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#DC1F26] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer transition-colors"
                >
                  {saving ? 'Saving...' : (isCreating ? 'Create Location' : 'Save Changes')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search managed locations, aliases, regions..."
            className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl pl-10 pr-3.5 py-2 text-xs text-[#0D2558] focus:outline-none placeholder:text-slate-400"
          />
        </div>

        <div className="flex items-center gap-2.5 text-xs text-slate-500">
          <span>Total Locations:</span>
          <span className="text-[#0D2558] font-bold">{locations.length}</span>
          <span className="text-slate-300">|</span>
          <span>Active Tabs:</span>
          <span className="text-[#163B8C] font-bold">{locations.filter(l => l.isActive).length}</span>
        </div>
      </div>

      {/* Locations Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F9FC] border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3.5 px-4">Order</th>
                <th className="py-3.5 px-4">Location Name</th>
                <th className="py-3.5 px-4">Slug</th>
                <th className="py-3.5 px-4">State / Country</th>
                <th className="py-3.5 px-4">Aliases / Sub-localities</th>
                <th className="py-3.5 px-4 text-center">Properties</th>
                <th className="py-3.5 px-4 text-center">Tab Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLocations.map((loc, idx) => (
                <tr key={loc.id} className="hover:bg-[#F7F9FC]/80 transition-colors">
                  
                  {/* Reorder / Priority */}
                  <td className="py-3.5 px-4 font-bold text-[#163B8C] whitespace-nowrap tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <span>#{loc.displayOrder || idx + 1}</span>
                      <div className="flex flex-col">
                        <button
                          onClick={() => handleMoveOrder(loc, 'up')}
                          disabled={idx === 0}
                          className="text-slate-400 hover:text-[#0D2558] disabled:opacity-30 disabled:pointer-events-none cursor-pointer p-0.5"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleMoveOrder(loc, 'down')}
                          disabled={idx === filteredLocations.length - 1}
                          className="text-slate-400 hover:text-[#0D2558] disabled:opacity-30 disabled:pointer-events-none cursor-pointer p-0.5"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </td>

                  {/* Name */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#DC1F26] shrink-0" />
                      <span className="text-sm font-bold text-[#0D2558]">{loc.name}</span>
                    </div>
                  </td>

                  {/* Slug */}
                  <td className="py-3.5 px-4 font-mono text-slate-500">
                    /{loc.slug}
                  </td>

                  {/* Region & Country */}
                  <td className="py-3.5 px-4 text-slate-600">
                    <span>{loc.stateRegion ? `${loc.stateRegion}, ` : ''}{loc.country || 'India'}</span>
                  </td>

                  {/* Aliases */}
                  <td className="py-3.5 px-4">
                    {loc.aliases && loc.aliases.length > 0 ? (
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {loc.aliases.slice(0, 3).map(a => (
                          <span key={a} className="px-2 py-0.5 bg-[#EEF3FB] border border-[#163B8C]/15 rounded-md text-[10px] font-medium text-[#163B8C]">
                            {a}
                          </span>
                        ))}
                        {loc.aliases.length > 3 && (
                          <span className="text-[10px] text-slate-400 font-medium">
                            +{loc.aliases.length - 3} more
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-300 italic text-[11px]">—</span>
                    )}
                  </td>

                  {/* Properties count */}
                  <td className="py-3.5 px-4 text-center">
                    <span className="px-2.5 py-0.5 bg-[#0D2558]/8 border border-[#0D2558]/15 rounded-full text-xs text-[#0D2558] font-bold tabular-nums">
                      {loc.propertyCount || 0}
                    </span>
                  </td>

                  {/* Active Toggle */}
                  <td className="py-3.5 px-4 text-center">
                    <button
                      onClick={() => handleToggleActive(loc)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider cursor-pointer border transition-colors ${
                        loc.isActive
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 border-slate-200 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {loc.isActive ? 'Active Tab' : 'Hidden'}
                    </button>
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleStartEdit(loc)}
                        className="p-2 bg-[#F7F9FC] border border-slate-200 text-[#0D2558] hover:bg-[#0D2558] hover:border-[#0D2558] hover:text-white rounded-lg cursor-pointer transition-colors"
                        title="Edit Location"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteLocation(loc)}
                        className="p-2 bg-red-50 border border-red-200 text-[#DC1F26] hover:bg-[#DC1F26] hover:border-[#DC1F26] hover:text-white rounded-lg cursor-pointer transition-colors"
                        title="Delete Location"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>

                </tr>
              ))}

              {filteredLocations.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500 italic">
                    No locations found matching your search. Click "Add New Location" above to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
