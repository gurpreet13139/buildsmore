/**
 * Google Maps Iframe Auto-Extraction, Manual Input Sanitization, Coordinate Fallback & SSR Tests
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import {
  extractGoogleMapsEmbedFromHtml,
  parseGoogleMapsEmbedInput,
  resolvePropertyMapEmbed,
  extractCoordinatesFromGoogleMapsUrl,
} from '../src/utils/mapEmbed';
import { PropertyDetailPage } from '../src/pages/PropertyDetailPage';
import { CurrencyProvider } from '../src/context/CurrencyContext';
import { Property } from '../src/types/property';

interface TestResult {
  name: string;
  success: boolean;
  error?: string;
}

function makeSampleProperty(overrides: Partial<Property> = {}): Property {
  return {
    id: 'prop-map-test-1',
    slug: 'skyline-residences-mohali',
    title: 'Skyline Residences Mohali',
    subtitle: 'Ultra-Luxury Penthouses',
    description: 'Signature residential enclave in Mohali.',
    price: 45000000,
    currency: 'INR',
    category: 'Residential',
    propertyType: 'Penthouse',
    status: 'Published',
    bedrooms: 4,
    bathrooms: 5,
    interiorAreaSqFt: 4200,
    areaUnit: 'sq ft',
    parkingSpaces: 2,
    address: 'Sector 66, Mohali',
    city: 'Mohali',
    stateRegion: 'Punjab',
    country: 'India',
    coordinates: { lat: 30.6799, lng: 76.7221 },
    images: [{ id: 'img-1', url: 'https://example.com/hero.jpg', caption: 'Skyline', isPrimary: true }],
    amenities: ['Private Club', '24x7 Security'],
    specifications: { Possession: 'Ready to Move', _mapEmbedUrl: 'should-not-leak' },
    seo: {
      metaTitle: 'Skyline Residences Mohali',
      metaDescription: 'Signature residential enclave in Mohali.',
      keywords: ['Mohali'],
    },
    source: { type: 'manual' },
    featured: true,
    isNewDevelopment: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function renderPropertyDetailSsr(prop: Property): string {
  return renderToStaticMarkup(
    React.createElement(
      StaticRouter,
      { location: `/property/${prop.slug}` },
      React.createElement(
        CurrencyProvider,
        null,
        React.createElement(PropertyDetailPage, {
          property: prop,
          allProperties: [prop],
          onBack: () => {},
          onNavigateCategory: () => {},
          onNavigate: () => {},
          isSaved: false,
          onToggleSave: () => {},
          onSelectProperty: () => {},
        })
      )
    )
  );
}

export async function runMapEmbedTests(): Promise<{
  passed: number;
  failed: number;
  results: TestResult[];
}> {
  const results: TestResult[] = [];
  let passed = 0;
  let failed = 0;

  const test = (name: string, fn: () => void) => {
    try {
      fn();
      passed++;
      results.push({ name, success: true });
    } catch (err: unknown) {
      failed++;
      results.push({
        name,
        success: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const assert = (cond: boolean, msg: string) => {
    if (!cond) throw new Error(msg);
  };

  test('Extracts Google Maps iframe src (including HTML entities) from external website HTML', () => {
    const html = `
      <div class="video"><iframe src="https://www.youtube.com/embed/abc123"></iframe></div>
      <section class="location-map">
        <iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3430.5!2d76.7221!3d30.6799&amp;hl=en" width="600" height="450" loading="lazy"></iframe>
      </section>
    `;
    const extracted = extractGoogleMapsEmbedFromHtml(html);
    assert(!!extracted, 'Expected Google Maps embed URL to be extracted');
    assert(
      extracted!.startsWith('https://www.google.com/maps/embed?pb='),
      `Unexpected URL: ${extracted}`
    );
    assert(!extracted!.includes('&amp;'), 'Expected HTML entities to be decoded cleanly');
  });

  test('Extracts lazy-loaded data-src Google Maps iframe from WordPress/Elementor HTML', () => {
    const html = `
      <iframe class="lazyload" data-src="https://maps.google.com/maps?q=Mohali%20Punjab&amp;z=15&amp;output=embed"></iframe>
    `;
    const extracted = extractGoogleMapsEmbedFromHtml(html);
    assert(!!extracted, 'Expected lazy-loaded data-src map embed URL to be extracted');
    assert(
      extracted!.includes('maps.google.com/maps') && extracted!.includes('output=embed'),
      `Unexpected lazy URL: ${extracted}`
    );
  });

  test('Parses pasted complete Google Maps <iframe> code and extracts coordinates', () => {
    const snippet = `<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3022.1!2d-73.9782!3d40.7648!2m3!1f0!2f0!3f0" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy"></iframe>`;
    const parsed = parseGoogleMapsEmbedInput(snippet);
    assert(
      parsed ===
        'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3022.1!2d-73.9782!3d40.7648!2m3!1f0!2f0!3f0',
      `Unexpected parsed embed URL: ${parsed}`
    );
    const coords = extractCoordinatesFromGoogleMapsUrl(parsed);
    assert(
      !!coords && Math.abs(coords.lat - 40.7648) < 0.001 && Math.abs(coords.lng - -73.9782) < 0.001,
      'Expected coordinates extracted from pb URL'
    );
  });

  test('Strictly rejects dangerous schemes, raw scripts, and non-Google domains', () => {
    const dangerousInputs = [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      '<iframe src="https://evil.example.com/maps/embed?pb=123"></iframe>',
      '<iframe src="https://www.google.com.evil.example/maps/embed?pb=123"></iframe>',
      '<script>alert("xss")</script>',
      'https://vimeo.com/123456',
    ];
    for (const bad of dangerousInputs) {
      const parsed = parseGoogleMapsEmbedInput(bad);
      assert(parsed === undefined, `Expected unsafe input to be rejected: ${bad} -> ${parsed}`);
    }
  });

  test('Resolves saved mapEmbedUrl first, then falls back to verified coordinates', () => {
    const customEmbed =
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3430!2d76.7221!3d30.6799';
    const withIframe = resolvePropertyMapEmbed({
      mapEmbedUrl: customEmbed,
      coordinates: { lat: 30.6799, lng: 76.7221 },
    });
    assert(
      withIframe.source === 'iframe' && withIframe.embedUrl === customEmbed,
      'Expected saved iframe to take priority'
    );

    const fallback = resolvePropertyMapEmbed({
      mapEmbedUrl: undefined,
      coordinates: { lat: 40.7648, lng: -73.9782 },
    });
    assert(
      fallback.source === 'coordinates' &&
        fallback.embedUrl === 'https://maps.google.com/maps?q=40.764800%2C-73.978200&z=15&output=embed',
      `Expected verified coordinates fallback, got ${fallback.source}: ${fallback.embedUrl}`
    );

    const invalidCoords = resolvePropertyMapEmbed({
      mapEmbedUrl: '',
      coordinates: { lat: 0, lng: 0 },
    });
    assert(
      invalidCoords.source === 'none' && !invalidCoords.embedUrl,
      'Expected 0,0 coordinates to return none'
    );
  });

  test('PropertyDetailPage SSR renders saved Google Maps iframe and filters internal _specs', () => {
    const customEmbed =
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3430!2d76.7221!3d30.6799';
    const prop = makeSampleProperty({ mapEmbedUrl: customEmbed });
    const html = renderPropertyDetailSsr(prop);
    assert(html.includes('<iframe'), 'Expected Google Maps iframe in SSR markup');
    assert(html.includes('https://www.google.com/maps/embed?pb='), 'Expected saved mapEmbedUrl in iframe src');
    assert(!html.includes('_mapEmbedUrl'), 'Expected internal _mapEmbedUrl spec to be hidden from public specs table');
  });

  test('PropertyDetailPage SSR falls back to verified coordinates map iframe when mapEmbedUrl is absent', () => {
    const prop = makeSampleProperty({
      mapEmbedUrl: undefined,
      coordinates: { lat: 40.7648, lng: -73.9782 },
    });
    const html = renderPropertyDetailSsr(prop);
    assert(
      html.includes('https://maps.google.com/maps?q=40.764800%2C-73.978200'),
      'Expected verified coordinates fallback Google Maps iframe in SSR markup'
    );
  });

  return { passed, failed, results };
}
