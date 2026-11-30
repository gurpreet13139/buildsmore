/**
 * BUILDsmore — Google Maps Iframe Extraction, Validation & Coordinate Fallback Utility
 *
 * Security:
 * - Never renders raw pasted HTML or untrusted iframes.
 * - Extracts only the `src` URL from an <iframe> snippet or raw URL input.
 * - Strictly allowlists official Google Maps HTTPS embed URLs to prevent XSS,
 *   `javascript:`/`data:` injection, or arbitrary third-party iframe embedding.
 */

import { PropertyCoordinates } from '../types/property';

const GOOGLE_MAPS_HOST_PATTERN =
  /^(?:www\.|maps\.)?google\.(?:com|co\.in|co\.uk|ca|com\.au|de|fr|es|it|ae|sg|ch|nl)$/i;

function decodeHtmlEntitiesMinimal(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&#38;/gi, '&')
    .replace(/&#x26;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

/**
 * Validates whether coordinates are real, finite geographic values (and not 0,0).
 */
export function hasVerifiedCoordinates(
  coords?: Partial<PropertyCoordinates> | null
): coords is PropertyCoordinates {
  if (!coords) return false;
  const lat = Number(coords.lat);
  const lng = Number(coords.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

/**
 * Builds a clean, API-key-free Google Maps embed URL from verified coordinates.
 */
export function buildCoordinatesMapEmbedUrl(
  coords?: Partial<PropertyCoordinates> | null
): string | undefined {
  if (!hasVerifiedCoordinates(coords)) return undefined;
  const lat = Number(coords.lat).toFixed(6);
  const lng = Number(coords.lng).toFixed(6);
  return `https://maps.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}&z=15&output=embed`;
}

/**
 * Attempts to extract verified coordinates from a Google Maps URL (embed pb or @lat,lng or q=lat,lng).
 */
export function extractCoordinatesFromGoogleMapsUrl(
  rawUrl?: string | null
): PropertyCoordinates | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const decoded = decodeHtmlEntitiesMinimal(rawUrl.trim());

  // 1. Standard embed `pb` parameter (!2d<lng>!3d<lat>)
  const pbLngMatch = decoded.match(/!2d(-?\d+(?:\.\d+)?)/);
  const pbLatMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)/);
  if (pbLatMatch && pbLngMatch) {
    const candidate = { lat: Number(pbLatMatch[1]), lng: Number(pbLngMatch[1]) };
    if (hasVerifiedCoordinates(candidate)) return candidate;
  }

  // 2. Share URL `/@lat,lng,15z`
  const atMatch = decoded.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const candidate = { lat: Number(atMatch[1]), lng: Number(atMatch[2]) };
    if (hasVerifiedCoordinates(candidate)) return candidate;
  }

  // 3. Query param `?q=lat,lng` or `ll=lat,lng`
  const qMatch = decoded.match(/[?&](?:q|ll)=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i);
  if (qMatch) {
    const candidate = { lat: Number(qMatch[1]), lng: Number(qMatch[2]) };
    if (hasVerifiedCoordinates(candidate)) return candidate;
  }

  return undefined;
}

/**
 * Normalizes and strictly validates a Google Maps embed URL.
 * Returns a clean HTTPS Google Maps embed URL, or undefined if rejected.
 */
export function sanitizeGoogleMapsEmbedUrl(rawUrl?: string | null): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  let candidate = decodeHtmlEntitiesMinimal(rawUrl.trim());
  if (!candidate) return undefined;

  // Handle protocol-relative URLs (e.g. //www.google.com/maps/embed?...)
  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
  }

  // Reject dangerous schemes immediately before URL parsing
  if (/^(?:javascript|data|vbscript|file):/i.test(candidate)) {
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return undefined;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return undefined;
  }

  if (!GOOGLE_MAPS_HOST_PATTERN.test(parsed.hostname)) {
    return undefined;
  }

  // Always enforce HTTPS
  parsed.protocol = 'https:';

  const path = parsed.pathname.toLowerCase();

  // Case A: Official Google Maps Embed iframe path (/maps/embed or /maps/embed/v1/...)
  if (path.startsWith('/maps/embed')) {
    return parsed.toString();
  }

  // Case B: Google My Maps embed (/maps/d/embed or /maps/d/u/0/embed)
  if (/^\/maps\/d(?:\/u\/\d+)?\/embed\b/.test(path)) {
    return parsed.toString();
  }

  // Case C: Classic Google Maps embed (?output=embed)
  if (path === '/maps' || path.startsWith('/maps/')) {
    const output = (parsed.searchParams.get('output') || '').toLowerCase();
    if (output === 'embed') {
      return parsed.toString();
    }

    // Helpful conversion: if an admin pastes a regular Google Maps share URL with coordinates
    // or a ?q= address, convert safely into a valid Google Maps output=embed URL.
    const coords = extractCoordinatesFromGoogleMapsUrl(parsed.toString());
    if (coords) {
      return buildCoordinatesMapEmbedUrl(coords);
    }

    const qParam = parsed.searchParams.get('q') || parsed.searchParams.get('query');
    if (qParam && qParam.trim().length > 1) {
      return `https://maps.google.com/maps?q=${encodeURIComponent(qParam.trim())}&z=15&output=embed`;
    }

    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch && placeMatch[1]) {
      const placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      if (placeName.length > 1) {
        return `https://maps.google.com/maps?q=${encodeURIComponent(placeName)}&z=15&output=embed`;
      }
    }
  }

  return undefined;
}

/**
 * Parses either a full pasted `<iframe ... src="..."></iframe>` HTML snippet
 * OR a direct Google Maps embed/share URL, returning a strictly validated HTTPS embed URL.
 */
export function parseGoogleMapsEmbedInput(input?: string | null): string | undefined {
  if (!input || typeof input !== 'string') return undefined;
  const trimmed = input.trim();
  if (!trimmed) return undefined;

  // If the user pasted full <iframe ...> HTML code, extract the src attribute safely
  if (/<iframe\b/i.test(trimmed)) {
    const srcMatch = trimmed.match(
      /<iframe\b[^>]*\b(?:src|data-src|data-lazy-src)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i
    );
    const extracted = srcMatch?.[1] || srcMatch?.[2] || srcMatch?.[3];
    return sanitizeGoogleMapsEmbedUrl(extracted);
  }

  return sanitizeGoogleMapsEmbedUrl(trimmed);
}

/**
 * Automatically extracts a Google Maps iframe `src` from fetched source HTML
 * (supports standard iframes, lazy-loaded data-src/data-lazy-src iframes,
 * and Elementor/WP embedded Google Maps embed URLs).
 */
export function extractGoogleMapsEmbedFromHtml(html?: string | null): string | undefined {
  if (!html || typeof html !== 'string') return undefined;

  // 1. Scan all <iframe> tags (preferring explicit Google Maps embed src / data-src / data-lazy-src)
  const iframeTagRegex = /<iframe\b[^>]*>/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = iframeTagRegex.exec(html)) !== null) {
    const tag = tagMatch[0];
    const attrRegex = /\b(?:src|data-src|data-lazy-src)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRegex.exec(tag)) !== null) {
      const candidate = attrMatch[1] || attrMatch[2] || attrMatch[3];
      const valid = sanitizeGoogleMapsEmbedUrl(candidate);
      if (valid) return valid;
    }
  }

  // 2. Fallback: look for direct official Google Maps embed URLs in HTML/Elementor JSON settings
  const directEmbedRegex =
    /(?:https?:)?\/\/(?:www\.|maps\.)?google\.[a-z.]+\/maps\/(?:embed(?:\?[^\s"'<>\\]+)?|d(?:\/u\/\d+)?\/embed\?[^\s"'<>\\]+)/gi;
  let directMatch: RegExpExecArray | null;
  while ((directMatch = directEmbedRegex.exec(html)) !== null) {
    const cleaned = directMatch[0].replace(/\\\//g, '/');
    const valid = sanitizeGoogleMapsEmbedUrl(cleaned);
    if (valid) return valid;
  }

  return undefined;
}

/**
 * Resolves the final safe embed URL to render on the Property Detail page:
 * 1. Saved Google Maps iframe embed URL (`property.mapEmbedUrl`)
 * 2. Fallback to verified coordinates (`property.coordinates`)
 */
export function resolvePropertyMapEmbed(property: {
  mapEmbedUrl?: string | null;
  coordinates?: Partial<PropertyCoordinates> | null;
}): {
  embedUrl?: string;
  source: 'iframe' | 'coordinates' | 'none';
} {
  const customEmbed = parseGoogleMapsEmbedInput(property.mapEmbedUrl);
  if (customEmbed) {
    return { embedUrl: customEmbed, source: 'iframe' };
  }

  const coordsEmbed = buildCoordinatesMapEmbedUrl(property.coordinates);
  if (coordsEmbed) {
    return { embedUrl: coordsEmbed, source: 'coordinates' };
  }

  return { embedUrl: undefined, source: 'none' };
}
