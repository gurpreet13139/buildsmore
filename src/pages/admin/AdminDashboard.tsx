import React, { useState, useEffect, useRef, useCallback } from 'react';
import { storage } from '../../services/storage';
import { BlogPost, HeroSlide, Property, Inquiry, InquiryStatus, AdminUser, DashboardStats } from '../../types/property';
import { useCurrency } from '../../context/CurrencyContext';
import { PropertyFormModal } from './PropertyFormModal';
import { WordPressSyncHub } from './WordPressSyncHub';
import { CsvTransferView } from './CsvTransferView';
import { TrophyHoldingsManager } from './TrophyHoldingsManager';
import { CuratedCollectionsManager } from './CuratedCollectionsManager';
import { LocationManager } from './LocationManager';
import { BlogManager } from './BlogManager';
import { HeroSliderManager } from './HeroSliderManager';
import { 
  Building2, 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  EyeOff, 
  Globe, 
  FileSpreadsheet, 
  MessageSquare, 
  LogOut, 
  Search, 
  CheckCircle, 
  Clock, 
  Shield, 
  Filter, 
  ExternalLink,
  TrendingUp,
  Inbox,
  Award,
  Layers,
  Sparkles,
  Trophy,
  MapPin,
  Image as ImageIcon,
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { getPrimaryPropertyImage } from '../../utils/propertyImages';
import { AppLink } from '../../components/common/AppLink';

export type AdminTabId =
  | 'properties'
  | 'trophy'
  | 'collections'
  | 'locations'
  | 'blogs'
  | 'hero-slides'
  | 'wordpress'
  | 'overview'
  | 'inquiries'
  | 'csv';

export const VALID_ADMIN_TABS: readonly AdminTabId[] = [
  'properties',
  'trophy',
  'collections',
  'locations',
  'blogs',
  'hero-slides',
  'wordpress',
  'overview',
  'inquiries',
  'csv',
];

interface AdminDashboardProps {
  adminUser: AdminUser;
  onLogout: () => void;
  onViewProperty: (property: Property) => void;
  properties: Property[];
  onRefreshProperties: () => void;
  blogs?: BlogPost[];
  onRefreshBlogs?: () => void;
  heroSlides?: HeroSlide[];
  onRefreshHeroSlides?: () => void;
  activeTab?: AdminTabId;
  onNavigate?: (path: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminUser,
  onLogout,
  onViewProperty,
  properties,
  onRefreshProperties,
  blogs,
  onRefreshBlogs,
  heroSlides,
  onRefreshHeroSlides,
  activeTab: routeActiveTab,
  onNavigate,
}) => {
  const { formatPrice } = useCurrency();
  const effectiveBlogs = blogs ?? storage.getBlogs(true);
  const refreshBlogs = onRefreshBlogs ?? onRefreshProperties;
  const effectiveHeroSlides = heroSlides ?? storage.getHeroSlides();
  const refreshHeroSlides = onRefreshHeroSlides ?? onRefreshProperties;

  const [localActiveTab, setLocalActiveTab] = useState<AdminTabId>(routeActiveTab || 'properties');
  const activeTab: AdminTabId = routeActiveTab ?? localActiveTab;

  const navigateToTab = (tab: AdminTabId) => {
    setLocalActiveTab(tab);
    onNavigate?.(`/admin/${tab}`);
  };

  useEffect(() => {
    if (routeActiveTab) {
      setLocalActiveTab(routeActiveTab);
    }
  }, [routeActiveTab]);

  // Horizontal scrollable tab strip state & controls
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const [hasTabOverflow, setHasTabOverflow] = useState(false);
  const [canScrollTabsLeft, setCanScrollTabsLeft] = useState(false);
  const [canScrollTabsRight, setCanScrollTabsRight] = useState(false);

  const updateTabScrollability = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setHasTabOverflow(scrollWidth > clientWidth + 2);
    setCanScrollTabsLeft(scrollLeft > 2);
    setCanScrollTabsRight(scrollLeft + clientWidth < scrollWidth - 2);
  }, []);

  useEffect(() => {
    updateTabScrollability();
    const el = tabsScrollRef.current;
    if (!el) return;

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateTabScrollability());
      resizeObserver.observe(el);
    }
    window.addEventListener('resize', updateTabScrollability);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateTabScrollability);
    };
  }, [updateTabScrollability, properties.length, effectiveBlogs.length, effectiveHeroSlides.length]);

  useEffect(() => {
    const el = tabsScrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
        const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0;
        if (!atStart && !atEnd) {
          e.preventDefault();
          el.scrollLeft += e.deltaY;
          updateTabScrollability();
        }
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [updateTabScrollability]);

  // Keep the active admin tab fully visible horizontally inside the tab strip (never vertically scrolls the page)
  useEffect(() => {
    const el = tabsScrollRef.current;
    if (!el) return;

    const timer = window.setTimeout(() => {
      const activeEl = el.querySelector<HTMLElement>('[data-admin-tab-active="true"]');
      if (activeEl && el.scrollWidth > el.clientWidth) {
        const containerRect = el.getBoundingClientRect();
        const tabRect = activeEl.getBoundingClientRect();
        if (tabRect.left < containerRect.left + 16) {
          el.scrollBy({ left: tabRect.left - containerRect.left - 24, behavior: 'smooth' });
        } else if (tabRect.right > containerRect.right - 16) {
          el.scrollBy({ left: tabRect.right - containerRect.right + 24, behavior: 'smooth' });
        }
      }
      updateTabScrollability();
    }, 50);

    return () => window.clearTimeout(timer);
  }, [activeTab, updateTabScrollability]);

  const scrollTabsBy = (offset: number) => {
    const el = tabsScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: offset, behavior: 'smooth' });
    window.setTimeout(updateTabScrollability, 280);
  };
  
  // Property management state
  const [propertySearch, setPropertySearch] = useState('');
  const [propertyCategoryFilter, setPropertyCategoryFilter] = useState('All');
  const [propertyStatusFilter, setPropertyStatusFilter] = useState('All');
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [editingInitialTab, setEditingInitialTab] = useState<'basics' | 'location' | 'media' | 'specs' | 'seo'>('basics');
  const [isCreatingProperty, setIsCreatingProperty] = useState(false);

  // Inquiries management state
  const [inquiries, setInquiries] = useState<Inquiry[]>(() => storage.getInquiries());
  const [selectedInquiry, setSelectedInquiry] = useState<Inquiry | null>(null);
  const [inquiryNotes, setInquiryNotes] = useState('');
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiSuccess, setApiSuccess] = useState<string | null>(null);

  const showSuccessBanner = (msg: string) => {
    setApiError(null);
    setApiSuccess(msg);
    setTimeout(() => setApiSuccess(null), 3500);
  };

  useEffect(() => {
    let active = true;
    storage
      .fetchInquiriesFromServer()
      .then((synced) => {
        if (active) setInquiries(synced);
      })
      .catch((err: unknown) => {
        if (active) {
          setApiError(err instanceof Error ? err.message : 'Unable to refresh client inquiries from server.');
        }
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  const stats: DashboardStats = storage.getDashboardStats();

  // Handlers for Properties
  const handleTogglePublish = async (id: string) => {
    setApiError(null);
    try {
      const updated = await storage.togglePublishPropertyAsync(id);
      onRefreshProperties();
      showSuccessBanner(`"${updated.title}" status updated to ${updated.status}.`);
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Failed to update publication status.');
    }
  };

  const handleDeleteProperty = async (id: string, title: string) => {
    if (!confirm(`Permanently remove "${title}" from the registry?`)) return;
    setApiError(null);
    try {
      await storage.deletePropertyAsync(id);
      onRefreshProperties();
      showSuccessBanner(`"${title}" permanently deleted.`);
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Failed to delete property.');
    }
  };

  const handleSaveProperty = async (saved: Property) => {
    setApiError(null);
    const persisted = await storage.savePropertyAsync(saved);
    onRefreshProperties();
    setEditingProperty(null);
    setIsCreatingProperty(false);
    showSuccessBanner(`"${persisted.title}" saved to portfolio.`);
  };

  // Handlers for Inquiries
  const handleUpdateInquiryStatus = async (id: string, status: InquiryStatus) => {
    setApiError(null);
    try {
      const updated = await storage.updateInquiryAsync(id, {
        status,
        notes: inquiryNotes,
      });
      setInquiries(storage.getInquiries());
      if (selectedInquiry?.id === id) {
        setSelectedInquiry(updated);
      }
      showSuccessBanner('Inquiry dossier updated cleanly.');
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Failed to update client inquiry.');
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    if (!confirm('Delete this inquiry lead permanently?')) return;
    setApiError(null);
    try {
      await storage.deleteInquiryAsync(id);
      setInquiries(storage.getInquiries());
      if (selectedInquiry?.id === id) {
        setSelectedInquiry(null);
      }
      showSuccessBanner('Inquiry removed.');
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Failed to delete inquiry.');
    }
  };

  // Filtered properties in Admin
  const filteredProperties = properties.filter((p) => {
    if (propertyCategoryFilter !== 'All' && p.category !== propertyCategoryFilter) return false;
    if (propertyStatusFilter !== 'All' && p.status !== propertyStatusFilter) return false;
    if (propertySearch.trim()) {
      const q = propertySearch.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
      
      {/* Top Admin Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#0c0f12] p-0.5 border border-[#0D2558]/15 shadow-sm shrink-0 overflow-hidden">
            <img
              src="/assets/aistudio/logo-builds_more_aa2f07ab.jpeg"
              alt="BUILDsmore Logo"
              className="w-full h-full rounded-[9px] object-cover"
            />
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2.5">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0D2558]">
                BUILDsmore Admin Console
              </h1>
              <span className="text-[10px] px-2.5 py-0.5 bg-[#0D2558]/8 text-[#163B8C] border border-[#0D2558]/20 rounded-full font-bold uppercase tracking-wider">
                {adminUser.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Signed in as <span className="font-semibold text-[#0D2558]">{adminUser.name}</span> ({adminUser.email}) · Concierge Hotline: <span className="font-semibold text-[#163B8C]">9779878303</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            onClick={() => setIsCreatingProperty(true)}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs uppercase font-bold tracking-wider rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-[#DC1F26]/20 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Property</span>
          </button>

          <button
            onClick={onLogout}
            className="px-3.5 py-2.5 bg-white border border-slate-200 hover:border-[#DC1F26]/40 hover:bg-red-50 text-slate-600 hover:text-[#DC1F26] text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Banners */}
      {apiError && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-xs font-medium rounded-xl flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#DC1F26] shrink-0" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setApiError(null)}
            className="text-[#DC1F26] hover:text-[#B91C1C] font-bold uppercase text-[11px] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {!apiError && apiSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-xl flex items-center gap-2.5 shadow-xs">
          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{apiSuccess}</span>
        </div>
      )}

      {/* Main Tab Navigation (URL-backed via /admin/:section, horizontally scrollable) */}
      <nav aria-label="Admin Console Sections" className="relative flex items-center gap-1.5 bg-white border border-slate-200 rounded-2xl px-2 pt-2 pb-1 shadow-xs">
        {hasTabOverflow && (
          <button
            type="button"
            onClick={() => scrollTabsBy(-280)}
            aria-label="Scroll admin tabs left"
            disabled={!canScrollTabsLeft}
            className={`shrink-0 flex items-center justify-center w-8 h-8 mb-1 rounded-xl bg-[#F7F9FC] border border-slate-200 text-[#0D2558] transition-all cursor-pointer z-10 ${
              canScrollTabsLeft
                ? 'hover:border-[#0D2558] hover:bg-[#0D2558] hover:text-white opacity-100 shadow-xs'
                : 'opacity-30 pointer-events-none'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <div className="relative min-w-0 flex-1 overflow-hidden">
          {canScrollTabsLeft && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 bottom-1 w-8 sm:w-12 bg-gradient-to-r from-white via-white/90 to-transparent z-[5]"
            />
          )}

          <div
            ref={tabsScrollRef}
            onScroll={updateTabScrollability}
            className="flex items-center gap-1 overflow-x-auto overflow-y-hidden flex-nowrap scroll-smooth touch-pan-x admin-tabs-scrollbar text-xs font-semibold pb-1.5"
          >
            {(
              [
                { id: 'properties', label: `1. All Properties (${properties.length})`, icon: Building2 },
                { id: 'trophy', label: '2. Trophy Holdings', icon: Trophy },
                { id: 'collections', label: '3. Curated Collections', icon: Layers },
                { id: 'locations', label: '4. Locations', icon: MapPin },
                { id: 'blogs', label: `5. Blog & Journal (${effectiveBlogs.length})`, icon: BookOpen },
                { id: 'hero-slides', label: `6. Hero Slider (${effectiveHeroSlides.length})`, icon: ImageIcon },
                { id: 'wordpress', label: '7. WordPress Import', icon: Globe },
                { id: 'overview', label: 'Dashboard & KPI', icon: TrendingUp },
                { id: 'inquiries', label: `Client Inquiries (${inquiries.filter(i => i.status === 'New').length} New)`, icon: MessageSquare },
                { id: 'csv', label: 'CSV Tools', icon: FileSpreadsheet },
              ] as Array<{ id: AdminTabId; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <AppLink
                  key={tab.id}
                  href={`/admin/${tab.id}`}
                  data-admin-tab-active={isActive ? 'true' : 'false'}
                  onNavigate={(dest) => {
                    setLocalActiveTab(tab.id);
                    onNavigate?.(dest);
                  }}
                  onClick={() => setLocalActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-2 py-2.5 px-3.5 rounded-xl border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#0D2558] text-white border-[#0D2558] font-bold shadow-sm shadow-[#0D2558]/15'
                      : 'bg-transparent border-transparent text-slate-600 hover:text-[#0D2558] hover:bg-[#F7F9FC]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FCA5A5]' : 'text-[#163B8C]'}`} />
                  <span>{tab.label}</span>
                </AppLink>
              );
            })}

            <button
              type="button"
              onClick={() => setIsCreatingProperty(true)}
              className="ml-2 px-3.5 py-2 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Property</span>
            </button>
          </div>

          {canScrollTabsRight && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 bottom-1 w-8 sm:w-12 bg-gradient-to-l from-white via-white/90 to-transparent z-[5]"
            />
          )}
        </div>

        {hasTabOverflow && (
          <button
            type="button"
            onClick={() => scrollTabsBy(280)}
            aria-label="Scroll admin tabs right"
            disabled={!canScrollTabsRight}
            className={`shrink-0 flex items-center justify-center w-8 h-8 mb-1 rounded-xl bg-[#F7F9FC] border border-slate-200 text-[#0D2558] transition-all cursor-pointer z-10 ${
              canScrollTabsRight
                ? 'hover:border-[#0D2558] hover:bg-[#0D2558] hover:text-white opacity-100 shadow-xs'
                : 'opacity-30 pointer-events-none'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </nav>

      {/* TAB 1: OVERVIEW & STATS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          
          {/* KPI Cards Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Total Registry Holdings
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-[#0D2558] mt-1.5 block tabular-nums">
                {stats.totalProperties}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {stats.publishedProperties} Published · {stats.draftProperties} Drafts
              </span>
            </div>

            <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                WordPress Imported
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-[#163B8C] mt-1.5 block tabular-nums">
                {stats.importedProperties}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {stats.connectedWordpressSites} Connected WP Sites
              </span>
            </div>

            <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Client Inquiries
              </span>
              <span className="text-2xl sm:text-3xl font-extrabold text-[#0D2558] mt-1.5 block tabular-nums">
                {stats.totalInquiries}
              </span>
              <span className="text-xs font-semibold text-emerald-600 mt-1 block">
                {stats.newInquiriesCount} Actionable New Leads
              </span>
            </div>

            <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Estimated Portfolio Value
              </span>
              <span className="text-xl sm:text-2xl font-extrabold text-[#DC1F26] mt-1.5 block tabular-nums">
                ₹{(((stats.portfolioValueINR ?? (stats.portfolioValueUSD * 86.5)) / 10_000_000)).toFixed(1)} Cr
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Aggregated Active Valuation
              </span>
            </div>
          </div>

          {/* Recent Inquiries Quick Feed */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-4 h-4 text-[#DC1F26]" />
                <h3 className="text-lg font-bold text-[#0D2558]">
                  Recent High-Value Inquiries
                </h3>
              </div>
              <AppLink
                href="/admin/inquiries"
                onNavigate={(dest) => {
                  setLocalActiveTab('inquiries');
                  onNavigate?.(dest);
                }}
                onClick={() => setLocalActiveTab('inquiries')}
                className="text-xs font-bold text-[#163B8C] hover:text-[#DC1F26] hover:underline cursor-pointer"
              >
                View CRM ({inquiries.length})
              </AppLink>
            </div>

            <div className="divide-y divide-slate-100">
              {inquiries.slice(0, 4).map((inq) => (
                <div key={inq.id} className="py-3.5 flex items-start justify-between gap-4 text-xs">
                  <div>
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="font-bold text-[#0D2558] text-sm">{inq.clientName}</span>
                      <span className="text-slate-500">({inq.email})</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        inq.status === 'New'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        {inq.status}
                      </span>
                    </div>
                    <p className="text-slate-600 mt-1 line-clamp-1 italic">
                      "{inq.message}"
                    </p>
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Target: <span className="font-medium text-[#0D2558]">{inq.propertyTitle || 'General Advisory'}</span> · {new Date(inq.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedInquiry(inq);
                      setInquiryNotes(inq.notes || '');
                      navigateToTab('inquiries');
                    }}
                    className="px-3.5 py-1.5 bg-[#F7F9FC] border border-slate-200 hover:bg-[#0D2558] hover:border-[#0D2558] hover:text-white text-[#0D2558] rounded-lg font-semibold text-xs cursor-pointer shrink-0 transition-colors"
                  >
                    Manage
                  </button>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* TAB 2: PROPERTIES CRUD TABLE */}
      {activeTab === 'properties' && (
        <div className="space-y-5">
          
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-slate-200 p-4 rounded-2xl shadow-xs text-xs">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={propertySearch}
                onChange={(e) => setPropertySearch(e.target.value)}
                placeholder="Search title, city, ID..."
                className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl pl-10 pr-3.5 py-2 text-[#0D2558] placeholder:text-slate-400 focus:outline-none transition-colors"
              />
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <select
                value={propertyCategoryFilter}
                onChange={(e) => setPropertyCategoryFilter(e.target.value)}
                className="flex-1 sm:flex-none bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] rounded-xl px-3.5 py-2 text-[#0D2558] font-medium focus:outline-none cursor-pointer"
              >
                <option value="All">All Categories</option>
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
                <option value="Plots/Land">Plots/Land</option>
                <option value="New Projects">New Projects</option>
              </select>

              <select
                value={propertyStatusFilter}
                onChange={(e) => setPropertyStatusFilter(e.target.value)}
                className="flex-1 sm:flex-none bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] rounded-xl px-3.5 py-2 text-[#0D2558] font-medium focus:outline-none cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
                <option value="Under Offer">Under Offer</option>
                <option value="Sold">Sold</option>
              </select>
            </div>
          </div>

          {/* Properties Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F7F9FC] border-b border-slate-200 text-slate-500 uppercase text-[11px] font-bold tracking-wider">
                    <th className="py-3.5 px-5">Estate</th>
                    <th className="py-3.5 px-3">Category</th>
                    <th className="py-3.5 px-3">Asking Price</th>
                    <th className="py-3.5 px-3">Location</th>
                    <th className="py-3.5 px-3">Source</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredProperties.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F9FC]/80 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          {(() => {
                            const primaryImg = getPrimaryPropertyImage(p);
                            return primaryImg.url ? (
                              <img
                                src={primaryImg.url}
                                alt={p.title}
                                className={`w-11 h-11 rounded-xl shrink-0 border border-slate-200 ${
                                  primaryImg.isLogo ? 'object-contain p-1 bg-slate-50' : 'object-cover bg-slate-100'
                                }`}
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-xl bg-[#0D2558]/10 text-[#0D2558] flex items-center justify-center font-bold text-sm shrink-0">
                                B
                              </div>
                            );
                          })()}
                          <div>
                            <span className="text-sm font-bold text-[#0D2558] block">
                              {p.title}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {p.bedrooms > 0 ? `${p.bedrooms} Beds · ` : ''}{p.interiorAreaSqFt ? `${p.interiorAreaSqFt.toLocaleString()} sq ft` : ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-medium text-slate-700">
                        {p.category}
                      </td>

                      <td className="py-3.5 px-3 text-[#0D2558] font-bold tabular-nums">
                        {p.currency} {p.price.toLocaleString()}
                      </td>

                      <td className="py-3.5 px-3 text-slate-600">
                        {p.city}, {p.country}
                      </td>

                      <td className="py-3.5 px-3">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                          p.source.type === 'wordpress'
                            ? 'bg-blue-50 text-[#163B8C] border-blue-200'
                            : p.source.type === 'csv'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                          {p.source.type}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <button
                          onClick={() => handleTogglePublish(p.id)}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer uppercase border transition-colors ${
                            p.status === 'Published'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {p.status}
                        </button>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onViewProperty(p)}
                            className="p-2 bg-[#F7F9FC] border border-slate-200 hover:bg-[#0D2558] hover:border-[#0D2558] hover:text-white text-[#0D2558] rounded-lg cursor-pointer transition-colors"
                            title="Inspect Live"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingInitialTab('media');
                              setEditingProperty(p);
                            }}
                            className="p-2 bg-[#F7F9FC] border border-slate-200 hover:bg-[#163B8C] hover:border-[#163B8C] hover:text-white text-[#163B8C] rounded-lg cursor-pointer transition-colors"
                            title="Upload / Change Main Image"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingInitialTab('basics');
                              setEditingProperty(p);
                            }}
                            className="p-2 bg-[#F7F9FC] border border-slate-200 hover:bg-[#0D2558] hover:border-[#0D2558] hover:text-white text-[#0D2558] rounded-lg cursor-pointer transition-colors"
                            title="Edit"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteProperty(p.id, p.title)}
                            className="p-2 bg-red-50 border border-red-200 hover:bg-[#DC1F26] hover:border-[#DC1F26] text-[#DC1F26] hover:text-white rounded-lg cursor-pointer transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* TAB 3: CLIENT INQUIRIES CRM */}
      {activeTab === 'inquiries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Inquiries Table */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 bg-[#F7F9FC] border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0D2558]">
                Client Transmissions ({inquiries.length})
              </h3>
              <span className="text-xs font-semibold text-[#163B8C]">
                {inquiries.filter(i => i.status === 'New').length} Pending Review
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {inquiries.map((inq) => {
                const isSelected = selectedInquiry?.id === inq.id;
                return (
                  <div
                    key={inq.id}
                    onClick={() => {
                      setSelectedInquiry(inq);
                      setInquiryNotes(inq.notes || '');
                    }}
                    className={`p-4 transition-colors cursor-pointer text-xs border-l-4 ${
                      isSelected
                        ? 'bg-[#EEF3FB] border-l-[#DC1F26]'
                        : 'border-l-transparent hover:bg-[#F7F9FC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#0D2558] text-sm">{inq.clientName}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                            inq.status === 'New'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : inq.status === 'In Negotiation'
                              ? 'bg-blue-50 text-[#163B8C] border-blue-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}>
                            {inq.status}
                          </span>
                        </div>
                        <p className="text-slate-500 mt-0.5">
                          {inq.email} · {inq.phone}
                        </p>
                        <p className="text-slate-700 mt-1 line-clamp-1 italic">
                          "{inq.message}"
                        </p>
                      </div>

                      <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                        {new Date(inq.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Inquiry Detail & Advisor Actions */}
          {selectedInquiry ? (
            <div className="lg:col-span-5 bg-white border border-slate-200 p-6 rounded-2xl space-y-5 shadow-xs">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
                <h4 className="text-lg font-bold text-[#0D2558]">
                  Lead Dossier: {selectedInquiry.clientName}
                </h4>
                <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-red-50 text-[#DC1F26] border border-red-200">
                  {selectedInquiry.preferredContactMethod}
                </span>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase block">Target Property</span>
                  <span className="text-[#0D2558] font-bold text-sm">{selectedInquiry.propertyTitle || 'General Advisory Mandate'}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#F7F9FC] p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Budget Indication</span>
                    <span className="text-[#0D2558] font-semibold mt-0.5 block">{selectedInquiry.investmentBudget || 'Disclosed under NDA'}</span>
                  </div>
                  <div className="bg-[#F7F9FC] p-3 rounded-xl border border-slate-200/80">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Scheduled Tour</span>
                    <span className="text-[#0D2558] font-semibold mt-0.5 block">{selectedInquiry.scheduledTourDate || 'Flexible'}</span>
                  </div>
                </div>

                <div className="bg-[#F7F9FC] p-4 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Confidential Message</span>
                  <p className="text-slate-700 leading-relaxed italic">
                    "{selectedInquiry.message}"
                  </p>
                </div>

                {/* Status Updater */}
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1.5">Update Status</label>
                  <select
                    value={selectedInquiry.status}
                    onChange={(e) => handleUpdateInquiryStatus(selectedInquiry.id, e.target.value as InquiryStatus)}
                    className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] rounded-xl px-3.5 py-2.5 text-[#0D2558] font-semibold cursor-pointer focus:outline-none"
                  >
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="In Negotiation">In Negotiation</option>
                    <option value="Closed">Closed</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>

                {/* Internal Advisor Notes */}
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1.5">Managing Advisor Notes</label>
                  <textarea
                    rows={3}
                    value={inquiryNotes}
                    onChange={(e) => setInquiryNotes(e.target.value)}
                    placeholder="Record NDA signing, verified proof of funds, or private viewing log..."
                    className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl p-3 text-[#0D2558] resize-none focus:outline-none"
                  />
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleUpdateInquiryStatus(selectedInquiry.id, selectedInquiry.status)}
                      className="px-4 py-2 bg-[#0D2558] hover:bg-[#163B8C] text-xs font-bold text-white rounded-xl cursor-pointer transition-colors"
                    >
                      Save Notes
                    </button>
                    <button
                      onClick={() => handleDeleteInquiry(selectedInquiry.id)}
                      className="px-3.5 py-2 bg-red-50 border border-red-200 hover:bg-[#DC1F26] text-xs font-semibold text-[#DC1F26] hover:text-white rounded-xl cursor-pointer flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Lead</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-5 p-12 bg-white border border-slate-200 rounded-2xl text-center text-sm text-slate-500 shadow-xs">
              Select an inquiry to review client details and update workflow status.
            </div>
          )}

        </div>
      )}

      {/* TAB 2: TROPHY HOLDINGS OF THE SEASON */}
      {activeTab === 'trophy' && (
        <TrophyHoldingsManager
          properties={properties}
          onRefreshProperties={onRefreshProperties}
          onViewProperty={onViewProperty}
        />
      )}

      {/* TAB 3: CURATED INVESTMENT COLLECTIONS */}
      {activeTab === 'collections' && (
        <CuratedCollectionsManager
          properties={properties}
          onRefreshProperties={onRefreshProperties}
        />
      )}

      {/* TAB 4: DYNAMIC LOCATION MANAGEMENT */}
      {activeTab === 'locations' && (
        <LocationManager
          properties={properties}
          onRefreshProperties={onRefreshProperties}
        />
      )}

      {/* TAB 5: BLOG & JOURNAL */}
      {activeTab === 'blogs' && (
        <BlogManager
          blogs={effectiveBlogs}
          onRefreshBlogs={refreshBlogs}
        />
      )}

      {/* TAB 6: HOMEPAGE HERO BANNER SLIDER */}
      {activeTab === 'hero-slides' && (
        <HeroSliderManager
          slides={effectiveHeroSlides}
          onRefreshSlides={refreshHeroSlides}
        />
      )}

      {/* TAB 7: WORDPRESS MULTI-SITE MIGRATION HUB */}
      {activeTab === 'wordpress' && (
        <WordPressSyncHub onRefreshProperties={onRefreshProperties} />
      )}

      {/* TAB 5: CSV PORTFOLIO TRANSFER */}
      {activeTab === 'csv' && (
        <CsvTransferView
          properties={properties}
          onRefreshProperties={onRefreshProperties}
        />
      )}

      {/* Create / Edit Property Modal */}
      {(isCreatingProperty || editingProperty) && (
        <PropertyFormModal
          key={`${editingProperty?.id || 'new'}-${editingInitialTab}`}
          property={editingProperty}
          initialTab={isCreatingProperty ? 'basics' : editingInitialTab}
          isOpen={true}
          onClose={() => {
            setIsCreatingProperty(false);
            setEditingProperty(null);
            setEditingInitialTab('basics');
          }}
          onSave={handleSaveProperty}
        />
      )}

    </div>
  );
};
