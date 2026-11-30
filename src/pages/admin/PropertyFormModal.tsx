import React, { useState } from 'react';
import { Property, PropertyCategory, PropertyType, PropertyStatus, CurrencyCode, PropertyImage } from '../../types/property';
import {
  X,
  Save,
  Plus,
  Trash2,
  Image as ImageIcon,
  Star,
  MapPin,
  Upload,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Map as MapIcon,
} from 'lucide-react';
import { storage } from '../../services/storage';
import { getPrimaryPropertyImage, isLogoFallbackImage, isManualPropertyImage } from '../../utils/propertyImages';
import {
  extractCoordinatesFromGoogleMapsUrl,
  parseGoogleMapsEmbedInput,
} from '../../utils/mapEmbed';

interface PropertyFormModalProps {
  property?: Property | null;
  initialTab?: 'basics' | 'location' | 'media' | 'specs' | 'seo';
  isOpen: boolean;
  onClose: () => void;
  onSave: (property: Property) => Promise<void> | void;
}

const INPUT_CLASS =
  'w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] placeholder:text-slate-400 focus:outline-none transition-colors';
const LABEL_CLASS = 'text-[11px] font-bold text-slate-600 uppercase tracking-wide block mb-1.5';

export const PropertyFormModal: React.FC<PropertyFormModalProps> = ({
  property,
  initialTab = 'basics',
  isOpen,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(property);

  const [activeTab, setActiveTab] = useState<'basics' | 'location' | 'media' | 'specs' | 'seo'>(initialTab);

  // Form State
  const [title, setTitle] = useState(property?.title || '');
  const [slug, setSlug] = useState(property?.slug || '');
  const [subtitle, setSubtitle] = useState(property?.subtitle || '');
  const [description, setDescription] = useState(property?.description || '');
  const [price, setPrice] = useState<number>(property?.price || 120000000);
  const [currency] = useState<CurrencyCode>('INR');
  const [category, setCategory] = useState<PropertyCategory>(property?.category || 'Residential');
  const [propertyType, setPropertyType] = useState<PropertyType>(property?.propertyType || 'Villa');
  const [status, setStatus] = useState<PropertyStatus>(property?.status || 'Published');
  const [featured, setFeatured] = useState<boolean>(property?.featured || false);
  const [isTrophyHolding, setIsTrophyHolding] = useState<boolean>(property?.isTrophyHolding || false);
  const [trophyOrder, setTrophyOrder] = useState<number>(property?.trophyOrder || 1);
  const [isLatestAdded, setIsLatestAdded] = useState<boolean>(property?.isLatestAdded !== undefined ? property.isLatestAdded : true);
  const [displayOrder, setDisplayOrder] = useState<number>(property?.displayOrder || 0);
  const [isNewDevelopment, setIsNewDevelopment] = useState<boolean>(property?.isNewDevelopment || false);

  // Location & Google Maps Embed
  const managedLocations = storage.getLocations(false);
  const [locationId, setLocationId] = useState<string>(() => {
    if (property?.locationId) return property.locationId;
    if (property?.city) {
      const match = storage.findMatchingLocation(property.city, property.address, property.locality);
      if (match) return match.id;
    }
    const def = storage.getLocations(false)[0];
    return def ? def.id : '';
  });
  const [address, setAddress] = useState(property?.address || '');
  const [locality, setLocality] = useState(property?.locality || '');
  const [city, setCity] = useState(property?.city || 'Chandigarh');
  const [stateRegion, setStateRegion] = useState(property?.stateRegion || 'Punjab / Tricity');
  const [country, setCountry] = useState(property?.country || 'India');
  const [lat, setLat] = useState<number>(property?.coordinates?.lat || 30.7333);
  const [lng, setLng] = useState<number>(property?.coordinates?.lng || 76.7794);
  const [mapEmbedInput, setMapEmbedInput] = useState<string>(property?.mapEmbedUrl || '');

  const parsedMapEmbedUrl = parseGoogleMapsEmbedInput(mapEmbedInput);
  const hasMapEmbedInput = mapEmbedInput.trim().length > 0;
  const mapEmbedInvalid = hasMapEmbedInput && !parsedMapEmbedUrl;
  const extractedMapCoords = parsedMapEmbedUrl
    ? extractCoordinatesFromGoogleMapsUrl(parsedMapEmbedUrl)
    : undefined;

  const handleMapEmbedChange = (value: string) => {
    setMapEmbedInput(value);
    const parsed = parseGoogleMapsEmbedInput(value);
    if (parsed) {
      const coords = extractCoordinatesFromGoogleMapsUrl(parsed);
      if (coords && !isEditing && lat === 30.7333 && lng === 76.7794) {
        setLat(Number(coords.lat.toFixed(6)));
        setLng(Number(coords.lng.toFixed(6)));
      }
    }
  };

  // Specs
  const [bedrooms, setBedrooms] = useState<number>(property?.bedrooms || 4);
  const [bathrooms, setBathrooms] = useState<number>(property?.bathrooms || 5);
  const [interiorAreaSqFt, setInteriorAreaSqFt] = useState<number>(property?.interiorAreaSqFt || 6500);
  const [areaUnit, setAreaUnit] = useState<string>(property?.areaUnit || 'sq ft');
  const [lotSizeAcres, setLotSizeAcres] = useState<number>(property?.lotSizeAcres || 0.5);
  const [yearBuilt] = useState<number>(property?.yearBuilt || 2025);
  const [parkingSpaces] = useState<number>(property?.parkingSpaces || 4);
  const [energyRating] = useState<string>(property?.energyRating || 'A+');

  // Media
  const [images, setImages] = useState<PropertyImage[]>(
    property?.images && property.images.length > 0
      ? property.images
      : [
          {
            id: `img-${Date.now()}`,
            url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=80',
            caption: 'Primary Facade',
            isPrimary: true,
            origin: 'fallback',
          },
        ]
  );
  const [hasManualMainImage, setHasManualMainImage] = useState<boolean>(
    Boolean(property?.hasManualMainImage || property?.images?.some(img => isManualPropertyImage(img)))
  );
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newImageCaption, setNewImageCaption] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadingMainImage, setUploadingMainImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Highlights
  const [highlights, setHighlights] = useState<string[]>(
    property?.highlights || [
      'Prime Landmark Location',
      '100% Verified Legal Title',
      'Exclusive Private Access',
    ]
  );
  const [newHighlight, setNewHighlight] = useState('');

  // Amenities
  const [amenities, setAmenities] = useState<string[]>(
    property?.amenities || [
      'Private Swimming Pool',
      'Panoramic Vistas',
      'Wine Cellar',
      'Subterranean Parking',
      'Smart Home Automation',
    ]
  );
  const [newAmenity, setNewAmenity] = useState('');

  // Specifications Key-Values (exclude internal _-prefixed metadata keys)
  const [specs, setSpecs] = useState<Array<{ key: string; val: string }>>(
    property?.specifications
      ? Object.entries(property.specifications)
          .filter(([key]) => !key.startsWith('_'))
          .map(([key, val]) => ({ key, val }))
      : [
          { key: 'Architectural Style', val: 'Contemporary Minimalist' },
          { key: 'Structural System', val: 'Post-Tensioned Concrete & Steel' },
          { key: 'Ceiling Height', val: '3.8m Clear' },
        ]
  );
  const [newSpecKey, setNewSpecKey] = useState('');
  const [newSpecVal, setNewSpecVal] = useState('');

  // SEO
  const [metaTitle, setMetaTitle] = useState(property?.seo?.metaTitle || '');
  const [metaDescription, setMetaDescription] = useState(property?.seo?.metaDescription || '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerateSlug = () => {
    const generated = title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
    setSlug(generated || `property-${Date.now()}`);
  };

  const handleMainImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMainImage(true);
    setUploadError(null);
    try {
      const url = await storage.uploadPhoto(file);
      const manualCover: PropertyImage = {
        id: `img-custom-${Date.now()}`,
        url,
        caption: `${title || property?.title || 'Property'} - Primary Cover`,
        isPrimary: true,
        origin: 'manual',
        isManual: true,
        isLogoFallback: false,
      };
      setImages(prev => [
        manualCover,
        ...prev.filter(img => img.url !== url).map(img => ({ ...img, isPrimary: false })),
      ]);
      setHasManualMainImage(true);
    } catch (err: any) {
      setUploadError(err.message || 'Main image upload failed');
    } finally {
      setUploadingMainImage(false);
      e.target.value = '';
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    setUploadingPhotos(true);
    setUploadError(null);
    try {
      const urls = await storage.uploadMultiplePhotos(files);
      const onlyLogoOrEmpty = images.length === 0 || images.every(img => isLogoFallbackImage(img, property || undefined));
      const newImgs: PropertyImage[] = urls.map((url, idx) => ({
        id: `img-custom-${Date.now()}-${idx}`,
        url,
        caption: `Gallery Photo ${images.length + idx + 1}`,
        isPrimary: onlyLogoOrEmpty && idx === 0,
        origin: 'manual',
        isManual: true,
        isLogoFallback: false,
      }));
      setImages(prev => {
        if (onlyLogoOrEmpty) {
          return [...newImgs, ...prev.map(p => ({ ...p, isPrimary: false }))];
        }
        return [...prev, ...newImgs];
      });
      if (onlyLogoOrEmpty) {
        setHasManualMainImage(true);
      }
    } catch (err: any) {
      setUploadError(err.message || 'Photo upload failed');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleAddHighlight = () => {
    if (!newHighlight.trim()) return;
    if (!highlights.includes(newHighlight.trim())) {
      setHighlights(prev => [...prev, newHighlight.trim()]);
    }
    setNewHighlight('');
  };

  const handleRemoveHighlight = (item: string) => {
    setHighlights(prev => prev.filter(h => h !== item));
  };

  const handleAddImage = () => {
    if (!newImageUrl.trim()) return;
    const onlyLogoOrEmpty = images.length === 0 || images.every(img => isLogoFallbackImage(img, property || undefined));
    const addedImg: PropertyImage = {
      id: `img-custom-${Date.now()}`,
      url: newImageUrl.trim(),
      caption: newImageCaption.trim() || 'Residence View',
      isPrimary: onlyLogoOrEmpty,
      origin: 'manual',
      isManual: true,
      isLogoFallback: false,
    };
    setImages(prev => (onlyLogoOrEmpty ? [addedImg, ...prev.map(i => ({ ...i, isPrimary: false }))] : [...prev, addedImg]));
    if (onlyLogoOrEmpty) setHasManualMainImage(true);
    setNewImageUrl('');
    setNewImageCaption('');
  };

  const handleRemoveImage = (id: string) => {
    setImages(prev => {
      const filtered = prev.filter(img => img.id !== id);
      if (filtered.length > 0 && !filtered.some(img => img.isPrimary)) {
        filtered[0].isPrimary = true;
      }
      setHasManualMainImage(filtered.some(img => isManualPropertyImage(img) && img.isPrimary));
      return filtered;
    });
  };

  const handleSetPrimaryImage = (id: string) => {
    setImages(prev => {
      const selected = prev.find(img => img.id === id);
      if (!selected) return prev;
      const updatedSelected: PropertyImage = {
        ...selected,
        isPrimary: true,
        isManual: true,
        origin: 'manual',
        isLogoFallback: false,
      };
      return [
        updatedSelected,
        ...prev.filter(img => img.id !== id).map(img => ({ ...img, isPrimary: false })),
      ];
    });
    setHasManualMainImage(true);
  };

  const handleAddAmenity = () => {
    if (!newAmenity.trim()) return;
    if (!amenities.includes(newAmenity.trim())) {
      setAmenities(prev => [...prev, newAmenity.trim()]);
    }
    setNewAmenity('');
  };

  const handleRemoveAmenity = (item: string) => {
    setAmenities(prev => prev.filter(a => a !== item));
  };

  const handleAddSpec = () => {
    if (!newSpecKey.trim() || !newSpecVal.trim()) return;
    setSpecs(prev => [...prev, { key: newSpecKey.trim(), val: newSpecVal.trim() }]);
    setNewSpecKey('');
    setNewSpecVal('');
  };

  const handleRemoveSpec = (idx: number) => {
    setSpecs(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    if (mapEmbedInvalid) {
      setActiveTab('location');
      setSaveError('Please enter a valid Google Maps iframe code or embed URL, or leave the map field empty to use coordinates.');
      return;
    }

    setSaving(true);

    const specRecord: Record<string, string> = {};
    specs.forEach(s => {
      if (s.key.trim() && !s.key.trim().startsWith('_')) {
        specRecord[s.key.trim()] = s.val.trim();
      }
    });

    const finalSlug = (slug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '')) || `property-${Date.now()}`;

    const saved: Property = {
      id: property?.id || `prop-${Date.now()}`,
      slug: finalSlug,
      title: title.trim(),
      subtitle: subtitle.trim() || `${bedrooms} Bedroom ${category} in ${city}`,
      description: description.trim(),
      price: Number(price),
      currency,
      category,
      propertyType,
      status,
      featured,
      isTrophyHolding,
      trophyOrder: isTrophyHolding ? Number(trophyOrder) : undefined,
      isLatestAdded,
      displayOrder: Number(displayOrder) || 0,
      isNewDevelopment,
      locationId: locationId || undefined,
      address: address.trim(),
      locality: locality.trim() || undefined,
      city: city.trim(),
      stateRegion: stateRegion.trim(),
      country: country.trim(),
      coordinates: { lat: Number(lat), lng: Number(lng) },
      mapEmbedUrl: parsedMapEmbedUrl,
      bedrooms: Number(bedrooms),
      bathrooms: Number(bathrooms),
      interiorAreaSqFt: Number(interiorAreaSqFt),
      areaUnit,
      lotSizeAcres: Number(lotSizeAcres) || undefined,
      yearBuilt: Number(yearBuilt) || undefined,
      parkingSpaces: Number(parkingSpaces) || undefined,
      energyRating,
      images,
      sourceLogoUrl: property?.sourceLogoUrl,
      hasManualMainImage,
      highlights,
      amenities,
      specifications: specRecord,
      seo: {
        metaTitle: metaTitle.trim() || `${title} – BUILDsmore Luxury Real Estate`,
        metaDescription: metaDescription.trim() || description.slice(0, 150),
        keywords: [locality, city, country, category].filter(Boolean) as string[],
      },
      source: property?.source || {
        type: 'manual',
        lastSyncedAt: new Date().toISOString(),
      },
      createdAt: property?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await onSave(saved);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save property changes to server.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D2558]/55 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white border border-slate-200 text-[#0D2558] rounded-2xl shadow-2xl flex flex-col max-h-[90vh] my-6 overflow-hidden">
        
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0D2558] via-[#163B8C] to-[#DC1F26] shrink-0" />

        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-slate-200 shrink-0">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#DC1F26] block">
              Portfolio Management
            </span>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0D2558]">
              {isEditing ? `Edit: ${property?.title}` : 'Register New Luxury Property'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-[#DC1F26] hover:bg-red-50 rounded-xl cursor-pointer transition-colors"
            aria-label="Close property modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation Strip */}
        <div className="flex items-center gap-1.5 px-6 pt-3 bg-[#F7F9FC] border-b border-slate-200 shrink-0 text-xs font-semibold overflow-x-auto no-scrollbar">
          {[
            { id: 'basics', label: '1. Core Details' },
            { id: 'location', label: '2. Location & Map' },
            { id: 'media', label: '3. Imagery' },
            { id: 'specs', label: '4. Specs & Amenities' },
            { id: 'seo', label: '5. SEO & Meta' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2.5 px-3.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-[#DC1F26] text-[#0D2558] font-bold bg-white rounded-t-xl'
                  : 'border-transparent text-slate-500 hover:text-[#0D2558]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Form Body Scroll Area */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 space-y-6 text-xs bg-white">
          
          {/* TAB 1: Core Details */}
          {activeTab === 'basics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-8">
                  <label className={LABEL_CLASS}>
                    Property Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. The Imperial Residence"
                    className={`${INPUT_CLASS} text-sm font-semibold`}
                  />
                </div>

                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wide block">
                      Unique Slug *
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
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="the-imperial-residence"
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  Subtitle / Architectural Headline
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Master-Crafted Triplex Penthouse Overlooking Sukhna Lake Enclave"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={LABEL_CLASS}>
                    Price in INR (₹) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#163B8C] font-bold">₹</span>
                    <input
                      type="number"
                      required
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      placeholder="120000000"
                      className={`${INPUT_CLASS} pl-8 font-semibold tabular-nums`}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Display Order
                  </label>
                  <input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    placeholder="0"
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Registry Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PropertyStatus)}
                    className={`${INPUT_CLASS} cursor-pointer font-medium`}
                  >
                    <option value="Published">Published (Public)</option>
                    <option value="Draft">Draft (Private)</option>
                    <option value="Under Offer">Under Offer</option>
                    <option value="Sold">Sold / Closed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL_CLASS}>
                    Asset Class Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PropertyCategory)}
                    className={`${INPUT_CLASS} cursor-pointer font-medium`}
                  >
                    <option value="Residential">Residential</option>
                    <option value="Commercial">Commercial</option>
                    <option value="Plots/Land">Plots/Land</option>
                    <option value="New Projects">New Projects</option>
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Property Architectural Type
                  </label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                    className={`${INPUT_CLASS} cursor-pointer font-medium`}
                  >
                    <option value="Villa">Villa</option>
                    <option value="Penthouse">Penthouse</option>
                    <option value="Chalet">Chalet</option>
                    <option value="Mansion">Mansion</option>
                    <option value="Historic Estate">Historic Estate</option>
                    <option value="Office Tower">Office Tower</option>
                    <option value="Retail Landmark">Retail Landmark</option>
                    <option value="Development Parcel">Development Parcel</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  Comprehensive Description *
                </label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail architectural concept, materials, master planning, views, and covenants..."
                  className={`${INPUT_CLASS} leading-relaxed`}
                />
              </div>

              {/* Status and Flags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#F7F9FC] p-4 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="accent-[#0D2558] rounded w-4 h-4"
                  />
                  <span className="font-semibold text-[#0D2558]">Featured Asset</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isLatestAdded}
                    onChange={(e) => setIsLatestAdded(e.target.checked)}
                    className="accent-[#0D2558] rounded w-4 h-4"
                  />
                  <span className="font-semibold text-[#0D2558]">Latest Added</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTrophyHolding}
                    onChange={(e) => setIsTrophyHolding(e.target.checked)}
                    className="accent-[#DC1F26] rounded w-4 h-4"
                  />
                  <span className="font-bold text-[#DC1F26]">Trophy Holdings</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isNewDevelopment}
                    onChange={(e) => setIsNewDevelopment(e.target.checked)}
                    className="accent-[#0D2558] rounded w-4 h-4"
                  />
                  <span className="font-semibold text-[#0D2558]">New Project</span>
                </label>
              </div>

              {isTrophyHolding && (
                <div className="p-4 bg-[#EEF3FB] border border-[#163B8C]/25 rounded-xl flex items-center justify-between gap-4">
                  <div className="text-xs">
                    <span className="font-bold text-[#0D2558] block">Trophy Holdings of the Season</span>
                    <span className="text-[11px] text-slate-600">This asset will appear in the curated marquee homepage section.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-[#163B8C]">Priority Order:</span>
                    <input
                      type="number"
                      value={trophyOrder}
                      onChange={(e) => setTrophyOrder(Number(e.target.value))}
                      className="w-16 bg-white border border-slate-300 focus:border-[#163B8C] rounded-lg px-2.5 py-1.5 text-xs text-[#0D2558] font-bold tabular-nums focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Location & Google Maps Embed */}
          {activeTab === 'location' && (
            <div className="space-y-4">
              
              {/* Admin-Managed Location Selector */}
              <div className="p-4 bg-[#EEF3FB] border border-[#163B8C]/25 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[#0D2558] uppercase font-bold text-xs flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#DC1F26]" />
                    Admin-Managed Location *
                  </label>
                  <span className="text-[10px] text-[#163B8C] font-semibold uppercase tracking-wide">
                    Dynamic Master Dropdown
                  </span>
                </div>
                <select
                  value={locationId}
                  onChange={(e) => {
                    const selId = e.target.value;
                    setLocationId(selId);
                    const selectedLoc = managedLocations.find(l => l.id === selId);
                    if (selectedLoc) {
                      setCity(selectedLoc.name);
                      if (selectedLoc.stateRegion) setStateRegion(selectedLoc.stateRegion);
                      if (selectedLoc.country) setCountry(selectedLoc.country);
                    }
                  }}
                  required
                  className="w-full bg-white border border-slate-300 focus:border-[#163B8C] rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] font-medium focus:outline-none cursor-pointer"
                >
                  <option value="">-- Select Admin Location --</option>
                  {managedLocations.map(loc => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} {loc.stateRegion ? `(${loc.stateRegion})` : ''} - {loc.country || 'India'}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-600 pt-0.5">
                  Properties linked to this location automatically show up under that location&apos;s public tab on Homepage &amp; Category pages.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-7">
                  <label className={LABEL_CLASS}>
                    Street Address / Estate Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 14 Himalayan Boulevard, Sector 8"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className={LABEL_CLASS}>
                    Locality / Sector / Neighborhood *
                  </label>
                  <input
                    type="text"
                    required
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="e.g. Sector 8 / Sukhna Lake Enclave"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={LABEL_CLASS}>City *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Chandigarh / Mohali / Mumbai"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>State / Region</label>
                  <input
                    type="text"
                    value={stateRegion}
                    onChange={(e) => setStateRegion(e.target.value)}
                    placeholder="e.g. Punjab / Chandigarh Tricity"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Country *</label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g. India"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className={LABEL_CLASS}>Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={lat}
                    onChange={(e) => setLat(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={lng}
                    onChange={(e) => setLng(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>

              {/* Optional Google Maps Iframe Code or Embed URL */}
              <div className="p-4 bg-[#F7F9FC] border border-slate-200 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wide text-[#0D2558] flex items-center gap-1.5">
                    <MapIcon className="w-4 h-4 text-[#163B8C]" />
                    Google Maps Embed Code or URL (Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    {extractedMapCoords && (
                      <button
                        type="button"
                        onClick={() => {
                          setLat(Number(extractedMapCoords.lat.toFixed(6)));
                          setLng(Number(extractedMapCoords.lng.toFixed(6)));
                        }}
                        className="text-[11px] font-bold text-[#163B8C] hover:text-[#DC1F26] bg-white border border-slate-200 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                      >
                        Apply Coordinates ({extractedMapCoords.lat.toFixed(4)}, {extractedMapCoords.lng.toFixed(4)})
                      </button>
                    )}
                    {hasMapEmbedInput && (
                      <button
                        type="button"
                        onClick={() => setMapEmbedInput('')}
                        className="text-[11px] font-semibold text-slate-500 hover:text-[#DC1F26] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={mapEmbedInput}
                  onChange={(e) => handleMapEmbedChange(e.target.value)}
                  placeholder='Paste full <iframe src="https://www.google.com/maps/embed?..."></iframe> code or Google Maps embed URL'
                  className="w-full bg-white border border-slate-200 focus:border-[#163B8C] rounded-xl p-3 text-xs text-[#0D2558] font-mono placeholder:text-slate-400 focus:outline-none leading-relaxed"
                />

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Only the verified Google Maps embed URL is stored and rendered on the property page. If left blank, the property detail page automatically falls back to the Latitude &amp; Longitude coordinates above.
                </p>

                {mapEmbedInvalid && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-[#DC1F26] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Unrecognized map embed. Please paste an official Google Maps <code className="font-mono font-semibold">&lt;iframe&gt;</code> snippet or a <code className="font-mono font-semibold">https://www.google.com/maps/embed?...</code> URL.
                    </span>
                  </div>
                )}

                {parsedMapEmbedUrl && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Verified Google Maps Embed URL detected</span>
                    </div>
                    <div className="w-full h-48 rounded-xl overflow-hidden border border-slate-200 bg-white">
                      <iframe
                        src={parsedMapEmbedUrl}
                        title={`${title || 'Property'} Map Preview`}
                        className="w-full h-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Media & Photos */}
          {activeTab === 'media' && (() => {
            const resolvedPrimary = getPrimaryPropertyImage({
              ...property,
              title: title || property?.title,
              images,
              hasManualMainImage,
              sourceLogoUrl: property?.sourceLogoUrl,
            });
            return (
            <div className="space-y-6">

              {/* Dedicated Main Cover Image Override Panel */}
              <div className="p-5 bg-[#EEF3FB] border border-[#163B8C]/25 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className={`w-28 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center ${
                      resolvedPrimary.isLogo ? 'bg-white p-2' : 'bg-slate-100'
                    }`}>
                      {resolvedPrimary.url ? (
                        <img
                          src={resolvedPrimary.url}
                          alt={title || 'Primary Cover'}
                          className={`w-full h-full ${resolvedPrimary.isLogo ? 'object-contain' : 'object-cover'}`}
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-[#0D2558] uppercase font-bold text-xs">
                          Main Cover Image
                        </h4>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase flex items-center gap-1 border ${
                          hasManualMainImage
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : resolvedPrimary.isLogo
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-white text-[#163B8C] border-slate-200'
                        }`}>
                          {hasManualMainImage && <ShieldCheck className="w-3 h-3" />}
                          <span>
                            {hasManualMainImage
                              ? 'Manual Override (Locked on Sync)'
                              : resolvedPrimary.isLogo
                              ? 'Source Website Logo Fallback'
                              : resolvedPrimary.origin === 'wp_featured'
                              ? 'WordPress Featured Photo'
                              : 'Scraped Property Photo'}
                          </span>
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Upload or change the main cover photo here. Manual images always take top priority and are never overwritten by WordPress syncs.
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <label className={`inline-flex items-center gap-2 px-4 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer shadow-sm transition-colors ${uploadingMainImage ? 'opacity-50 pointer-events-none' : ''}`}>
                      {uploadingMainImage ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload / Change Main Image</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleMainImageUpload}
                        className="hidden"
                        disabled={uploadingMainImage}
                      />
                    </label>
                  </div>
                </div>
              </div>
              
              {/* Direct Multi-Photo File Uploader */}
              <div className="p-5 bg-[#F7F9FC] border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-[#0D2558] uppercase font-bold text-xs flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5 text-[#163B8C]" />
                      Add Additional Gallery Photos
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Select multiple photos from your local system (JPG, PNG, WebP) to add to the property gallery.
                    </p>
                  </div>
                  <div>
                    <label className={`inline-flex items-center gap-2 px-4 py-2 bg-[#0D2558] hover:bg-[#163B8C] text-white text-xs font-bold uppercase tracking-wider rounded-xl cursor-pointer shadow-xs transition-colors ${uploadingPhotos ? 'opacity-50 pointer-events-none' : ''}`}>
                      {uploadingPhotos ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Browse Files</span>
                        </>
                      )}
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                        disabled={uploadingPhotos}
                      />
                    </label>
                  </div>
                </div>

                {uploadError && (
                  <p className="text-xs text-[#DC1F26] bg-red-50 p-2.5 rounded-xl border border-red-200">
                    {uploadError}
                  </p>
                )}
              </div>

              {/* Add Photo via URL */}
              <div className="p-4 bg-[#F7F9FC] border border-slate-200 rounded-2xl space-y-3">
                <h4 className="font-bold text-slate-600 uppercase text-[11px]">Or Add Image by URL / CDN Link</h4>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-7">
                    <input
                      type="url"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/... or asset URL"
                      className="w-full bg-white border border-slate-200 focus:border-[#163B8C] rounded-xl px-3.5 py-2 text-xs text-[#0D2558] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="text"
                      value={newImageCaption}
                      onChange={(e) => setNewImageCaption(e.target.value)}
                      placeholder="Caption (e.g. Master Living Suite)"
                      className="w-full bg-white border border-slate-200 focus:border-[#163B8C] rounded-xl px-3.5 py-2 text-xs text-[#0D2558] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddImage}
                      className="w-full py-2 bg-[#0D2558] hover:bg-[#163B8C] text-white font-bold uppercase tracking-wider rounded-xl cursor-pointer flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add URL
                    </button>
                  </div>
                </div>
              </div>

              {/* Photos Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0D2558] uppercase block">
                    Configured Gallery Photos ({images.length})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Click star to set Cover Image
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {images.map((img) => (
                    <div
                      key={img.id}
                      className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 bg-slate-100 group ${
                        img.isPrimary ? 'border-[#DC1F26] shadow-sm' : 'border-slate-200'
                      }`}
                    >
                      <img src={img.url} alt={img.caption} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-[#0D2558]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryImage(img.id)}
                          className={`p-2 rounded-lg text-xs cursor-pointer ${
                            img.isPrimary ? 'bg-[#DC1F26] text-white' : 'bg-white text-[#0D2558] hover:bg-[#DC1F26] hover:text-white'
                          }`}
                          title="Set as Primary Cover"
                        >
                          <Star className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          className="p-2 bg-[#DC1F26] text-white rounded-lg hover:bg-[#B91C1C] cursor-pointer"
                          title="Delete photo"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {img.isPrimary && (
                        <span className="absolute top-2 left-2 bg-[#DC1F26] text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm">
                          Primary Cover
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

            </div>
            );
          })()}

          {/* TAB 4: Specs, Amenities & Highlights */}
          {activeTab === 'specs' && (
            <div className="space-y-6">
              
              {/* Basic Quantities */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Bedrooms</label>
                  <input
                    type="number"
                    value={bedrooms}
                    onChange={(e) => setBedrooms(Number(e.target.value))}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Bathrooms</label>
                  <input
                    type="number"
                    value={bathrooms}
                    onChange={(e) => setBathrooms(Number(e.target.value))}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Interior Area</label>
                  <input
                    type="number"
                    value={interiorAreaSqFt}
                    onChange={(e) => setInteriorAreaSqFt(Number(e.target.value))}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS}>Area Unit</label>
                  <select
                    value={areaUnit}
                    onChange={(e) => setAreaUnit(e.target.value)}
                    className={`${INPUT_CLASS} cursor-pointer`}
                  >
                    <option value="sq ft">sq ft</option>
                    <option value="sq yd">sq yd (Gaj)</option>
                    <option value="acres">Acres</option>
                    <option value="sq m">sq m</option>
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Lot Size (Acres)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={lotSizeAcres}
                    onChange={(e) => setLotSizeAcres(Number(e.target.value))}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              </div>

              {/* Property Highlights */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0D2558] uppercase block text-xs">
                    Key Architectural Highlights ({highlights.length})
                  </span>
                  <span className="text-[11px] text-slate-500">Shown prominently on detail page</span>
                </div>
                <div className="space-y-1.5">
                  {highlights.map(h => (
                    <div key={h} className="flex items-center justify-between bg-[#F7F9FC] px-3.5 py-2 rounded-xl border border-slate-200">
                      <span className="text-[#0D2558] font-medium text-xs">• {h}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveHighlight(h)}
                        className="text-slate-400 hover:text-[#DC1F26] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newHighlight}
                    onChange={(e) => setNewHighlight(e.target.value)}
                    placeholder="e.g. Unobstructed Himalayan Foothill Views / Rooftop Helipad..."
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={handleAddHighlight}
                    className="px-4 py-2.5 bg-[#0D2558] hover:bg-[#163B8C] text-white text-xs font-bold rounded-xl cursor-pointer transition-colors shrink-0"
                  >
                    Add Highlight
                  </button>
                </div>
              </div>

              {/* Amenities Management */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <span className="font-bold text-[#0D2558] uppercase block">
                  Estate Amenities Multi-Select ({amenities.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {amenities.map(a => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#EEF3FB] border border-[#163B8C]/20 rounded-full text-xs font-medium text-[#0D2558]"
                    >
                      <span>{a}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAmenity(a)}
                        className="text-slate-500 hover:text-[#DC1F26] cursor-pointer font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newAmenity}
                    onChange={(e) => setNewAmenity(e.target.value)}
                    placeholder="Add amenity (e.g. Private Helipad, Wine Cellar...)"
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={handleAddAmenity}
                    className="px-4 py-2.5 bg-[#0D2558] hover:bg-[#163B8C] text-white text-xs font-bold rounded-xl cursor-pointer transition-colors shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Detailed Specifications Key-Values */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <span className="font-bold text-[#0D2558] uppercase block">
                  Technical Specifications
                </span>
                <div className="space-y-2">
                  {specs.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-[#F7F9FC] p-2.5 rounded-xl border border-slate-200">
                      <span className="font-bold text-[#163B8C] w-1/3 truncate">{s.key}</span>
                      <span className="text-[#0D2558] flex-1 truncate">{s.val}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSpec(idx)}
                        className="text-slate-400 hover:text-[#DC1F26] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                  <input
                    type="text"
                    value={newSpecKey}
                    onChange={(e) => setNewSpecKey(e.target.value)}
                    placeholder="Specification Key (e.g. Ceiling Height)"
                    className={`sm:col-span-5 ${INPUT_CLASS}`}
                  />
                  <input
                    type="text"
                    value={newSpecVal}
                    onChange={(e) => setNewSpecVal(e.target.value)}
                    placeholder="Value (e.g. 4.2m Double Height)"
                    className={`sm:col-span-5 ${INPUT_CLASS}`}
                  />
                  <button
                    type="button"
                    onClick={handleAddSpec}
                    className="sm:col-span-2 py-2.5 bg-[#0D2558] hover:bg-[#163B8C] text-white text-xs font-bold rounded-xl cursor-pointer transition-colors"
                  >
                    Add
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* TAB 5: SEO */}
          {activeTab === 'seo' && (
            <div className="space-y-4">
              <div>
                <label className={LABEL_CLASS}>
                  Meta Title Tag
                </label>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="e.g. Villa Sol de Mar – Port d'Andratx Luxury Real Estate"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>
                  Meta Description
                </label>
                <textarea
                  rows={3}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder="Summarize key architectural features and price for Google search snippets (120-160 chars)..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

          {saveError && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-[#DC1F26] flex items-start gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Modal Footer Controls */}
          <div className="flex items-center justify-end gap-3 pt-5 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs uppercase font-bold rounded-xl cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-xs uppercase tracking-wider font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-[#DC1F26]/20"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : (isEditing ? 'Save Revisions' : 'Publish to Registry')}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
