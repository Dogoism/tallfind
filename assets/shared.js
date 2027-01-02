/*
 * Shared chrome + analytics for static pages (trust pages, SEO landing pages).
 *
 * Populates #siteHeader and #siteFooter with the same layout as the SPA home,
 * renders the consent banner, and attaches the document-level outbound-click
 * listener that emits the same GA4 events as app.js.
 *
 * Expected body attribute: data-page="<slug>" (used as source_page in events).
 */
(function () {
    'use strict';

    var CONSENT_KEY = 'tallfind_analytics_consent';
    var GA_ID = 'G-98C0R7CN01';
    var ROOT_URL = window.location.protocol === 'file:' ? '../index.html' : '/';
    var RESOURCES_URL = window.location.protocol === 'file:' ? '../resources/index.html' : '/resources/';

    function pageUrl(page) {
        return window.location.protocol === 'file:' ? '../' + page + '/index.html' : '/' + page + '/';
    }

    var trackEvent = window.trackEvent || function () {};

    // ── Header / Footer markup ───────────────────────────────────────────────
    var headerHTML =
        '<a class="skip-link" href="#content">Skip to main content</a>'
        + '<header>'
        + '<a class="logo" href="' + ROOT_URL + '" aria-label="TallFind home">Tall<em>Find</em></a>'
        + '<nav class="header-nav" aria-label="Main">'
        +   '<a class="pill pill-sm" href="' + ROOT_URL + '?tab=men">Men</a>'
        +   '<a class="pill pill-sm" href="' + ROOT_URL + '?tab=women">Women</a>'
        +   '<a class="pill pill-sm" href="' + pageUrl('how-we-review') + '"' + (document.body.dataset.page === 'how-we-review' ? ' aria-current="page"' : '') + '>How we review</a>'
        +   '<a class="pill pill-sm" href="' + RESOURCES_URL + '"' + (document.body.dataset.page === 'resources' ? ' aria-current="page"' : '') + '>Resources</a>'
        + '</nav>'
        + '<a class="search-wrap" href="' + ROOT_URL + '?tab=men#searchInput" aria-label="Search stores">'
        +   '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>'
        +   '<span>Search stores</span>'
        + '</a>'
        + '<div class="header-actions">'
        +   '<a class="pill pill-ghost pill-sm" href="' + ROOT_URL + '?modal=submit" aria-label="Submit a Store">Submit</a>'
        +   '<a class="pill pill-ghost pill-sm" href="' + ROOT_URL + '?modal=feedback" aria-label="Feedback">Feedback</a>'
        + '</div>'
        + '</header>';

    function footerHTML() {
        return '<footer class="hp-footer">'
            + '<div class="hp-footer-inner">'
            +   '<div class="hp-footer-grid">'
            +     '<div class="hp-footer-brand">'
            +       '<div class="hp-footer-logo">Tall<em>Find</em></div>'
            +       '<p>Tall clothing stores<br>for men and women.</p>'
            +     '</div>'
            +     '<div class="hp-footer-col">'
            +       '<h2>Directory</h2>'
            +       '<ul>'
            +         '<li><a href="' + ROOT_URL + '?tab=men">Men’s Tall</a></li>'
            +         '<li><a href="' + ROOT_URL + '?tab=women">Women’s Tall</a></li>'
            +         '<li><a href="' + ROOT_URL + '?tab=men&ft=tallSpecific">Tall-Only Brands</a></li>'
            +       '</ul>'
            +     '</div>'
            +     '<div class="hp-footer-col">'
            +       '<h2>Trust</h2>'
            +       '<ul>'
            +         '<li><a href="' + pageUrl('about') + '">About</a></li>'
            +         '<li><a href="' + pageUrl('how-we-review') + '">How We Review</a></li>'
            +         '<li><a href="' + pageUrl('guides') + '">Guides</a></li>'
            +         '<li><a href="' + RESOURCES_URL + '">Tall Resources</a></li>'
            +         '<li><a href="' + pageUrl('partnerships') + '">Partnerships</a></li>'
            +         '<li><a href="' + pageUrl('privacy') + '">Privacy</a></li>'
            +         '<li><a href="' + pageUrl('terms') + '">Terms</a></li>'
            +       '</ul>'
            +     '</div>'
            +   '</div>'
            +   '<div class="hp-footer-bottom">'
            +     '<span>© ' + new Date().getFullYear() + ' TallFind · No active affiliate links as of December 2026. Brands can’t pay to be listed. <a href="' + pageUrl('how-we-review') + '#disclosure">Affiliate disclosure</a>.</span>'
            +     '<span class="hp-footer-legal">TallFind is an independent directory. Store and brand names are trademarks of their owners and are used only to identify them.</span>'
            +   '</div>'
            + '</div>'
            + '</footer>';
    }

    // ── Consent banner ───────────────────────────────────────────────────────
    function renderConsentBanner() {
        if (document.getElementById('consentBanner')) return;
        var banner = document.createElement('section');
        banner.id = 'consentBanner';
        banner.className = 'consent-banner';
        banner.setAttribute('aria-labelledby', 'consentTitle');
        banner.innerHTML =
            '<div class="consent-title" id="consentTitle">Privacy settings</div>'
            + '<div class="consent-text">We use analytics to understand site usage and improve TallFind. You can accept or reject analytics tracking.</div>'
            + '<div class="consent-actions">'
            +   '<button id="consentReject" class="pill pill-sm" type="button" aria-label="Reject analytics">Reject</button>'
            +   '<button id="consentAccept" class="pill pill-sm" type="button" aria-label="Accept analytics">Accept</button>'
            + '</div>';
        document.querySelector('header').after(banner);

        var configured = false;
        function configureGA() {
            if (configured || typeof gtag !== 'function') return;
            configured = true;
            gtag('config', GA_ID);
        }
        function setConsent(choice) {
            var hadFocus = banner.contains(document.activeElement);
            try { localStorage.setItem(CONSENT_KEY, choice); } catch (e) { /* Storage disabled. */ }
            if (typeof gtag === 'function') {
                if (choice === 'accepted') {
                    gtag('consent', 'update', { analytics_storage: 'granted' });
                    configureGA();
                } else {
                    gtag('consent', 'update', {
                        ad_storage: 'denied',
                        analytics_storage: 'denied',
                        ad_user_data: 'denied',
                        ad_personalization: 'denied'
                    });
                }
            }
            banner.classList.remove('open');
            if (hadFocus) document.getElementById('content').focus();
        }

        var saved;
        try { saved = localStorage.getItem(CONSENT_KEY); } catch (e) { /* Prompt on this visit. */ }
        if (saved === 'accepted') setConsent('accepted');
        else if (saved === 'rejected') setConsent('rejected');
        else banner.classList.add('open');

        document.getElementById('consentAccept').addEventListener('click', function () { setConsent('accepted'); });
        document.getElementById('consentReject').addEventListener('click', function () { setConsent('rejected'); });
    }

    // ── Outbound click tracking ──────────────────────────────────────────────
    function installOutboundTracker() {
        if (window.__tallfindOutboundInstalled) return;
        window.__tallfindOutboundInstalled = true;
        document.addEventListener('click', function (e) {
            var a = e.target.closest ? e.target.closest('a[href]') : null;
            if (!a) return;
            var host;
            try { host = new URL(a.href, location.href).host; } catch (err) { return; }
            if (!host || host === location.host) return;
            var slug = a.dataset.storeSlug || null;
            var name = a.dataset.storeName
                || (a.dataset.store ? decodeURIComponent(a.dataset.store) : null);
            var network = a.dataset.affiliateNetwork || 'none';
            var source = (document.body && document.body.dataset.page) || 'static';
            trackEvent('outbound_click', {
                store_slug: slug,
                store_name: name,
                source_page: source,
                destination_domain: host,
                affiliate_network: network
            }, { beacon: true });
            if (name) {
                trackEvent('visit_store', { store_name: name, tab: source }, { beacon: true });
            }
        });
    }

    // Parsing a URL can add a trailing slash; that alone is not an affiliate change.
    function sameUrl(a, b) {
        if (a === b) return true;
        try { return new URL(a).toString() === new URL(b).toString(); } catch (e) { return false; }
    }

    // ── Rewrite outbound <a> tags using affiliate config ────────────────────
    // rel="sponsored" is added only to a link whose URL the config actually changed.
    function applyAffiliates() {
        if (!window.Tallfind || !window.Tallfind.affiliates) return;
        window.Tallfind.affiliates.ready.then(function () {
            var cfg = window.Tallfind.affiliates.getConfig() || {};
            var links = document.querySelectorAll('a[data-store-slug][data-store-url]');
            for (var i = 0; i < links.length; i++) {
                var a = links[i];
                var slug = a.dataset.storeSlug;
                var rawUrl = a.dataset.storeUrl;
                if (!slug || !rawUrl || !cfg[slug]) continue;
                var transformed = window.Tallfind.affiliates.affiliateUrl({
                    name: a.dataset.storeName || slug,
                    url: rawUrl,
                    slug: slug
                });
                if (transformed) {
                    a.href = transformed;
                    a.dataset.affiliateNetwork = cfg[slug].network || 'none';
                    if (!sameUrl(transformed, rawUrl)) a.relList.add('noopener', 'noreferrer', 'sponsored');
                }
            }
        });
    }

    // ── Bootstrap ────────────────────────────────────────────────────────────
    function mount() {
        var header = document.getElementById('siteHeader');
        if (header) header.outerHTML = headerHTML;
        var footer = document.getElementById('siteFooter');
        if (footer) footer.outerHTML = footerHTML();
        renderConsentBanner();
        installOutboundTracker();
        applyAffiliates();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mount);
    } else {
        mount();
    }
})();
