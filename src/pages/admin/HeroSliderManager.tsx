import React, { useRef, useState } from 'react';
import { HeroSlide } from '../../types/property';
import { storage } from '../../services/storage';
import {
  DEFAULT_HERO_DESCRIPTION,
  DEFAULT_HERO_FALLBACK_IMAGE_URL,
  DEFAULT_HERO_HEADING,
  DEFAULT_HERO_VIDEO_URL,
  isHeroSlideComplete,
  isHeroVideoUrl,
} from '../../utils/heroSlides';
import {
  Image as ImageIcon,
  Film,
  Plus,
  Edit,
  Trash2,
  Upload,
  Save,
  X,
  ArrowUp,
  ArrowDown,
  GripVertical,
  CheckCircle2,
  AlertCircle,
  Info,
  Layers,
} from 'lucide-react';

interface HeroSliderManagerProps {
  slides: HeroSlide[];
  onRefreshSlides: () => void;
}

export const HeroSliderManager: React.FC<HeroSliderManagerProps> = ({
  slides,
  onRefreshSlides,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Strictly 3 editable fields per slide: Banner Media (exclusively Image OR Video), Heading, Content/Description
  const [mediaKind, setMediaKind] = useState<'image' | 'video'>('video');
  const [imageUrl, setImageUrl] = useState('');
  const [heading, setHeading] = useState('');
  const [description, setDescription] = useState('');

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const orderedSlides = [...slides].sort((a, b) => a.displayOrder - b.displayOrder);
  const activeCount = orderedSlides.filter((s) => isHeroSlideComplete(s)).length;
  const previewIsVideo = imageUrl.trim() ? isHeroVideoUrl(imageUrl) : mediaKind === 'video';

  const showSuccess = (msg: string) => {
    setErrorMsg(null);
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const resetForm = () => {
    setEditingId(null);
    setMediaKind('video');
    setImageUrl('');
    setHeading('');
    setDescription('');
    setErrorMsg(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const handleOpenEdit = (slide: HeroSlide) => {
    const existingUrl = slide.imageUrl || '';
    setEditingId(slide.id);
    setMediaKind(isHeroVideoUrl(existingUrl) ? 'video' : 'image');
    setImageUrl(existingUrl);
    setHeading(slide.heading || '');
    setDescription(slide.description || '');
    setErrorMsg(null);
    setIsFormOpen(true);
  };

  const handleSelectMediaKind = (nextKind: 'image' | 'video') => {
    setMediaKind(nextKind);
    setErrorMsg(null);
    // Ensure a slide never holds mismatched media when switching between Image and Video
    if (imageUrl.trim()) {
      const currentIsVideo = isHeroVideoUrl(imageUrl);
      if ((nextKind === 'video' && !currentIsVideo) || (nextKind === 'image' && currentIsVideo)) {
        setImageUrl('');
      }
    }
  };

  const handleUploadMedia = async (file: File) => {
    const token = storage.getAdminToken();
    if (!token) {
      setErrorMsg('Administrator authentication is required to upload banner images or videos.');
      return;
    }

    setUploadingMedia(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('media', file);

      const res = await fetch('/api/upload-hero-media', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) {
        throw new Error(data?.message || data?.error || 'Banner media upload failed.');
      }

      const uploadedType: 'image' | 'video' =
        data.mediaType === 'video' || isHeroVideoUrl(data.url) ? 'video' : 'image';
      setMediaKind(uploadedType);
      setImageUrl(data.url);
      showSuccess(
        uploadedType === 'video'
          ? 'Banner video uploaded successfully.'
          : 'Banner image uploaded successfully.'
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload banner media.');
    } finally {
      setUploadingMedia(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanImage = imageUrl.trim();
    const cleanHeading = heading.trim();
    const cleanDesc = description.trim();

    if (!cleanImage || !cleanHeading || !cleanDesc) {
      setErrorMsg(
        'Banner Image/Video, Heading, and Content/Description are all required for a slide to display.'
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await storage.saveHeroSlideAsync({
        ...(editingId ? { id: editingId } : {}),
        imageUrl: cleanImage,
        heading: cleanHeading,
        description: cleanDesc,
      });
      onRefreshSlides();
      setIsFormOpen(false);
      resetForm();
      showSuccess(editingId ? 'Hero banner slide updated.' : 'New hero banner slide added.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save hero banner slide.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlide = async (id: string) => {
    setErrorMsg(null);
    try {
      await storage.deleteHeroSlideAsync(id);
      setPendingDeleteId(null);
      if (editingId === id) {
        setIsFormOpen(false);
        resetForm();
      }
      onRefreshSlides();
      showSuccess('Hero banner slide removed.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete hero banner slide.');
    }
  };

  const commitOrder = async (nextOrdered: HeroSlide[]) => {
    if (reordering || nextOrdered.length < 2) return;
    setReordering(true);
    setErrorMsg(null);
    try {
      await storage.reorderHeroSlidesAsync(nextOrdered.map((s) => s.id));
      onRefreshSlides();
      showSuccess('Slide order updated.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reorder slides.');
    } finally {
      setReordering(false);
    }
  };

  const handleMoveSlide = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= orderedSlides.length) return;
    const copy = [...orderedSlides];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    commitOrder(copy);
  };

  const handleDropOnSlide = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = orderedSlides.findIndex((s) => s.id === draggedId);
    const toIdx = orderedSlides.findIndex((s) => s.id === targetId);
    setDraggedId(null);
    setDragOverId(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const copy = [...orderedSlides];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    commitOrder(copy);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#EEF3FB] text-[#163B8C] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0D2558] tracking-tight">
              Homepage Hero Banner Slider
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Manage dynamic homepage hero slides. Each slide supports Banner Image or Video, Heading,
            and Content/Description.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="px-4 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Slide</span>
        </button>
      </div>

      {/* Status Alerts */}
      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 text-[#B91C1C] text-xs font-medium rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#DC1F26] shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-[#DC1F26] hover:text-[#991B1B] font-bold uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {!errorMsg && successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Default Fallback Notice */}
      <div className="p-4 bg-[#EEF3FB] border border-[#163B8C]/20 rounded-xl flex items-start gap-3">
        <Info className="w-4 h-4 text-[#163B8C] shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600 leading-relaxed">
          {activeCount === 0 ? (
            <>
              <strong className="text-[#0D2558]">Default Hero Banner Active:</strong> No complete
              custom slides are configured yet. The homepage automatically displays the default
              Buildsmore architectural banner ({DEFAULT_HERO_HEADING}) so the hero is never blank.
            </>
          ) : (
            <>
              <strong className="text-[#0D2558]">
                {activeCount} Active {activeCount === 1 ? 'Slide' : 'Slides'} Live on Homepage:
              </strong>{' '}
              {activeCount > 1
                ? 'Automatic sliding with smooth crossfade transitions is active for both image and video slides. Drag slides or use the arrows below to change display order.'
                : 'Add a second slide to enable automatic multi-slide transitions. Deleting all slides automatically restores the default Buildsmore hero banner.'}
            </>
          )}
        </div>
      </div>

      {/* Add / Edit Slide Form (Strictly 3 Editable Fields: Media Image/Video, Heading, Description) */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveSlide}
          className="bg-white border border-[#163B8C]/30 rounded-2xl p-6 space-y-5 shadow-md"
        >
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
            <h3 className="text-xl font-extrabold text-[#0D2558] tracking-tight">
              {editingId ? 'Edit Hero Slide' : 'Add Hero Banner Slide'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                resetForm();
              }}
              aria-label="Close slide editor"
              className="text-slate-400 hover:text-[#0D2558] p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Field 1: Exclusive Banner Image OR Video (Upload / Replace / Remove + Live Preview) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block">
                1. Banner Background Media (Choose Image or Video) *
              </label>

              {/* Mutually Exclusive Media Type Toggle */}
              <div
                className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F7F9FC] p-1"
                role="radiogroup"
                aria-label="Select banner background media type"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={mediaKind === 'image'}
                  onClick={() => handleSelectMediaKind('image')}
                  className={`px-3.5 py-1.5 text-[11px] font-bold uppercase rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                    mediaKind === 'image'
                      ? 'bg-[#0D2558] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0D2558]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Image</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mediaKind === 'video'}
                  onClick={() => handleSelectMediaKind('video')}
                  className={`px-3.5 py-1.5 text-[11px] font-bold uppercase rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
                    mediaKind === 'video'
                      ? 'bg-[#0D2558] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#0D2558]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Video</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5 relative aspect-[16/9] bg-[#F7F9FC] border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center">
                {imageUrl.trim() ? (
                  previewIsVideo ? (
                    <>
                      <video
                        key={imageUrl.trim()}
                        src={imageUrl.trim()}
                        controls
                        muted
                        loop
                        playsInline
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#0D2558]/90 text-white text-[10px] font-bold uppercase rounded-md flex items-center gap-1 pointer-events-none shadow-xs">
                        <Film className="w-3 h-3" />
                        <span>Video</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <img
                        src={imageUrl.trim()}
                        alt="Slide banner preview"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#0D2558]/90 text-white text-[10px] font-bold uppercase rounded-md flex items-center gap-1 pointer-events-none shadow-xs">
                        <ImageIcon className="w-3 h-3" />
                        <span>Image</span>
                      </span>
                    </>
                  )
                ) : (
                  <div className="text-center p-4 space-y-1.5 text-slate-400">
                    <div className="flex items-center justify-center">
                      {mediaKind === 'video' ? (
                        <Film className="w-6 h-6 text-[#163B8C]" />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-[#163B8C]" />
                      )}
                    </div>
                    <span className="text-[11px] font-medium block">
                      {mediaKind === 'video'
                        ? 'No banner video selected yet'
                        : 'No banner image selected yet'}
                    </span>
                  </div>
                )}
              </div>

              <div className="md:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={
                      mediaKind === 'video'
                        ? 'video/mp4,video/webm,video/quicktime'
                        : 'image/jpeg,image/png,image/webp,image/avif'
                    }
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleUploadMedia(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingMedia}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-[#0D2558] hover:bg-[#163B8C] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingMedia
                        ? mediaKind === 'video'
                          ? 'Uploading Video...'
                          : 'Uploading Image...'
                        : imageUrl.trim()
                          ? mediaKind === 'video'
                            ? 'Replace Video'
                            : 'Replace Image'
                          : mediaKind === 'video'
                            ? 'Upload Video'
                            : 'Upload Image'}
                    </span>
                  </button>

                  {mediaKind === 'video' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMediaKind('video');
                        setImageUrl(DEFAULT_HERO_VIDEO_URL);
                        setErrorMsg(null);
                      }}
                      className="px-3 py-2 bg-[#EEF3FB] border border-[#163B8C]/20 hover:border-[#163B8C] text-[#0D2558] text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                    >
                      Use Buildsmore Drone Video
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMediaKind('image');
                        setImageUrl(DEFAULT_HERO_FALLBACK_IMAGE_URL);
                        setErrorMsg(null);
                      }}
                      className="px-3 py-2 bg-[#EEF3FB] border border-[#163B8C]/20 hover:border-[#163B8C] text-[#0D2558] text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                    >
                      Use Default Image
                    </button>
                  )}

                  {imageUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="px-3 py-2 bg-red-50 border border-red-200 hover:bg-[#DC1F26] text-[#DC1F26] hover:text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
                    >
                      Remove Media
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setImageUrl(nextVal);
                    if (nextVal.trim()) {
                      setMediaKind(isHeroVideoUrl(nextVal) ? 'video' : 'image');
                    }
                  }}
                  placeholder={
                    mediaKind === 'video'
                      ? '/uploads/...mp4 or /assets/aistudio/buildsmore-drone-hero_7194a756.mp4'
                      : '/uploads/...jpg or https://... (upload image above or paste URL)'
                  }
                  className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0D2558] placeholder:text-slate-400 focus:outline-none font-mono transition-colors"
                />
                <p className="text-[11px] text-slate-500">
                  {mediaKind === 'video'
                    ? 'Video mode: supports MP4, WebM, and MOV up to 50MB. Plays muted, auto-playing, and looped as the banner background (never combined with an image).'
                    : 'Image mode: supports landscape JPEG, PNG, WebP, and AVIF up to 10MB. Displays cleanly as the banner background (never combined with a video).'}
                </p>
              </div>
            </div>
          </div>

          {/* Field 2: Heading */}
          <div className="space-y-1.5">
            <label
              htmlFor="hero-slide-heading"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block"
            >
              2. Heading *
            </label>
            <input
              id="hero-slide-heading"
              type="text"
              required
              maxLength={200}
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
              placeholder={DEFAULT_HERO_HEADING}
              className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-sm text-[#0D2558] placeholder:text-slate-400 focus:outline-none transition-colors"
            />
          </div>

          {/* Field 3: Content / Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="hero-slide-description"
              className="text-[11px] font-bold uppercase tracking-wider text-slate-600 block"
            >
              3. Content / Description *
            </label>
            <textarea
              id="hero-slide-description"
              required
              rows={3}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={DEFAULT_HERO_DESCRIPTION}
              className="w-full bg-[#F7F9FC] border border-slate-200 focus:border-[#163B8C] focus:bg-white rounded-xl px-3.5 py-2.5 text-sm text-[#0D2558] placeholder:text-slate-400 focus:outline-none resize-y transition-colors"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                resetForm();
              }}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold uppercase rounded-xl cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingMedia}
              className="px-5 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50 shadow-sm transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Slide...' : editingId ? 'Save Changes' : 'Create Slide'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Slides List (with Image/Video Preview, Reorder, Edit, Delete) */}
      {orderedSlides.length > 0 ? (
        <div className="space-y-3">
          {orderedSlides.map((slide, idx) => {
            const complete = isHeroSlideComplete(slide);
            const slideIsVideo = isHeroVideoUrl(slide.imageUrl);
            const isConfirmingDelete = pendingDeleteId === slide.id;
            const isDragTarget = dragOverId === slide.id && draggedId !== slide.id;

            return (
              <div
                key={slide.id}
                draggable
                onDragStart={() => setDraggedId(slide.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== slide.id) setDragOverId(slide.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === slide.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnSlide(slide.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`bg-white border rounded-2xl p-4 shadow-xs transition-all ${
                  isDragTarget
                    ? 'border-[#163B8C] bg-[#EEF3FB]/50 shadow-md'
                    : 'border-slate-200 hover:border-[#163B8C]/40'
                }`}
              >
                <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                  {/* Drag & Order Badge */}
                  <div className="flex md:flex-col items-center gap-2 shrink-0 text-slate-400">
                    <GripVertical className="w-4 h-4 cursor-grab hover:text-[#0D2558]" />
                    <span className="text-[11px] font-bold px-2 py-0.5 bg-[#EEF3FB] border border-[#163B8C]/20 text-[#0D2558] rounded-md">
                      #{idx + 1}
                    </span>
                  </div>

                  {/* Thumbnail Preview (Image or Video) */}
                  <div className="relative w-full md:w-48 aspect-[16/9] bg-[#F7F9FC] border border-slate-200 rounded-xl overflow-hidden shrink-0">
                    {slide.imageUrl ? (
                      slideIsVideo ? (
                        <>
                          <video
                            src={slide.imageUrl}
                            muted
                            loop
                            playsInline
                            controls
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 bg-[#0D2558]/90 text-white text-[9px] font-bold uppercase rounded-md flex items-center gap-1 pointer-events-none">
                            <Film className="w-2.5 h-2.5" />
                            <span>Video</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <img
                            src={slide.imageUrl}
                            alt={slide.heading || `Hero slide ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 bg-[#0D2558]/90 text-white text-[9px] font-bold uppercase rounded-md flex items-center gap-1 pointer-events-none">
                            <ImageIcon className="w-2.5 h-2.5" />
                            <span>Image</span>
                          </span>
                        </>
                      )
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}
                  </div>

                  {/* Slide Content */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-[#0D2558] leading-snug">
                        {slide.heading || '(Missing Heading)'}
                      </h4>
                      <span
                        className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                          complete
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {complete ? 'Active' : 'Incomplete (Skipped)'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {slide.description || '(Missing Description)'}
                    </p>
                  </div>

                  {/* Reorder + Edit + Delete Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                    <button
                      type="button"
                      disabled={idx === 0 || reordering}
                      onClick={() => handleMoveSlide(idx, -1)}
                      title="Move slide up"
                      aria-label={`Move slide ${idx + 1} up`}
                      className="p-2 bg-white border border-slate-200 hover:border-[#163B8C] hover:text-[#163B8C] text-slate-600 rounded-lg cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedSlides.length - 1 || reordering}
                      onClick={() => handleMoveSlide(idx, 1)}
                      title="Move slide down"
                      aria-label={`Move slide ${idx + 1} down`}
                      className="p-2 bg-white border border-slate-200 hover:border-[#163B8C] hover:text-[#163B8C] text-slate-600 rounded-lg cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEdit(slide)}
                      className="px-3 py-2 bg-[#EEF3FB] border border-[#163B8C]/20 hover:bg-[#0D2558] hover:text-white text-[#0D2558] text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteSlide(slide.id)}
                          className="px-3 py-2 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg cursor-pointer transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(slide.id)}
                        className="px-3 py-2 bg-red-50 border border-red-200 hover:bg-[#DC1F26] text-[#DC1F26] hover:text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Default Fallback Preview Card when 0 custom slides exist */
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="flex flex-col md:flex-row gap-6 items-center">
            <div className="relative w-full md:w-64 aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-[#F7F9FC]">
              <video
                src={DEFAULT_HERO_VIDEO_URL}
                controls
                muted
                loop
                playsInline
                preload="metadata"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#0D2558]/90 text-white text-[10px] font-bold uppercase rounded-md flex items-center gap-1 pointer-events-none">
                <Film className="w-3 h-3" />
                <span>Default Video</span>
              </span>
            </div>
            <div className="flex-1 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#DC1F26] block">
                Active Default Homepage Banner
              </span>
              <h3 className="text-xl font-extrabold text-[#0D2558] tracking-tight">{DEFAULT_HERO_HEADING}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{DEFAULT_HERO_DESCRIPTION}</p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="px-4 py-2.5 bg-[#DC1F26] hover:bg-[#B91C1C] text-white text-xs font-bold uppercase tracking-wider rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Custom Image or Video Slide</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
