document.addEventListener('DOMContentLoaded', function() {
    const currentYear = document.getElementById('current-year');
    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    setupMobileMenu();
    setupSmoothScroll();
    setupNavHighlight();
    makeAllLinksOpenInNewTab();
    setupLinkObserver();
    renderStaticCategoryBadges();

    loadNews();
    loadHonors();
    loadPublications();
});

const WHITE_THUMBNAIL_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="100%" height="100%" fill="white"/></svg>')}`;
const PUBLICATION_CATEGORY_OVERRIDES = {};
const PUBLICATION_CATEGORY_META = {
    und: {
        label: 'UND',
        fullLabel: 'Visual Understanding',
        tagClass: 'pub-category-und',
        inlineStyle: 'background-color:#dbeafe;color:#0369a1;'
    },
    gen: {
        label: 'GEN',
        fullLabel: 'Visual Generation',
        tagClass: 'pub-category-gen',
        inlineStyle: 'background-color:#ede9fe;color:#6d28d9;'
    },
    pho: {
        label: 'PHO',
        fullLabel: 'Computational Photography',
        tagClass: 'pub-category-pho',
        inlineStyle: 'background-color:#d1fae5;color:#047857;'
    }
};

function setupMobileMenu() {
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');

    if (!mobileMenuBtn || !mobileMenu) {
        return;
    }

    mobileMenuBtn.addEventListener('click', () => {
        mobileMenu.classList.toggle('hidden');
    });

    mobileMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            mobileMenu.classList.add('hidden');
        });
    });
}

function renderStaticCategoryBadges() {
    document.querySelectorAll('[data-category-badge]').forEach(node => {
        const category = String(node.getAttribute('data-category-badge') || '').toLowerCase();
        const tag = createPublicationCategoryTag(category);
        if (!tag) {
            return;
        }

        const parentTagName = node.parentElement && node.parentElement.tagName
            ? node.parentElement.tagName.toLowerCase()
            : '';
        if (parentTagName === 'h3') {
            tag.style.marginLeft = '0.3rem';
            tag.style.flexShrink = '0';
        }

        node.replaceWith(tag);
    });
}

function setupSmoothScroll() {
    const navLinks = document.querySelectorAll('.nav-links a, .mobile-menu a');

    navLinks.forEach(link => {
        link.addEventListener('click', function(event) {
            const href = this.getAttribute('href');
            if (!href || !href.startsWith('#')) {
                return;
            }

            const target = document.querySelector(href);
            if (!target) {
                return;
            }

            event.preventDefault();
            const nav = document.querySelector('.top-nav');
            const navHeight = nav ? nav.offsetHeight : 0;
            const top = target.offsetTop - navHeight - 20;

            window.scrollTo({
                top,
                behavior: 'smooth'
            });
        });
    });
}

function setupNavHighlight() {
    const navLinks = document.querySelectorAll('.nav-links a');
    const sections = document.querySelectorAll('section[id]');
    const nav = document.querySelector('.top-nav');

    if (!navLinks.length || !sections.length || !nav) {
        return;
    }

    window.addEventListener('scroll', () => {
        let current = '';
        const navHeight = nav.offsetHeight;

        sections.forEach(section => {
            if (window.pageYOffset >= section.offsetTop - navHeight - 100) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            const target = (link.getAttribute('href') || '').replace('#', '');
            if (target === current || (current === 'homepage' && target === 'about')) {
                link.classList.add('active');
            }
        });
    });
}

function loadNews() {
    const homeContainer = document.getElementById('news-container');
    const allContainer = document.getElementById('all-news-container');

    if (!homeContainer && !allContainer) {
        return;
    }

    fetch(getDataPath('news.json'))
        .then(handleJsonResponse)
        .then(items => {
            if (homeContainer) {
                renderNewsItems(items.slice(0, 8), homeContainer);
            }
            if (allContainer) {
                renderNewsItems(items, allContainer);
            }
        })
        .catch(error => {
            console.error('Error loading news data:', error);
        });
}

function loadHonors() {
    const homeContainer = document.getElementById('honors-container');
    const allContainer = document.getElementById('all-honors-container');

    if (!homeContainer && !allContainer) {
        return;
    }

    fetch(getDataPath('honors.json'))
        .then(handleJsonResponse)
        .then(items => {
            if (homeContainer) {
                renderHonorsItems(items.slice(0, 8), homeContainer);
            }
            if (allContainer) {
                renderHonorsItems(items, allContainer);
            }
        })
        .catch(error => {
            console.error('Error loading honors data:', error);
        });
}

function loadPublications() {
    const featuredContainer = document.getElementById('featured-publications-container');
    const allContainer = document.getElementById('all-publications-container');

    if (!featuredContainer && !allContainer) {
        return;
    }

    fetch(getDataPath('publications.json'))
        .then(handleJsonResponse)
        .then(publications => {
            if (featuredContainer) {
                const featured = publications
                    .filter(pub => pub.showOnHomepage)
                    .sort(compareFeaturedPublications);
                renderFeaturedPublications(featuredContainer, featured);
            }

            if (allContainer) {
                renderAllPublicationsPage(allContainer, publications);
            }
        })
        .catch(error => {
            console.error('Error loading publications data:', error);
            const container = featuredContainer || allContainer;
            if (container) {
                container.innerHTML = '<p>Failed to load publications.</p>';
            }
        });
}

function renderFeaturedPublications(container, publications) {
    container.innerHTML = '';

    if (!publications.length) {
        container.innerHTML = '<p>No featured publications available.</p>';
        return;
    }

    const list = document.createElement('ul');
    list.className = 'pub-list-ul';

    publications.forEach(pub => {
        list.appendChild(createPublicationItem(pub));
    });

    container.appendChild(list);
}

function renderAllPublicationsPage(container, publications) {
    const filter = getPublicationFilter();
    const filterIndicator = document.getElementById('filter-indicator');

    const categorizedPublications = publications.map(pub => ({
        ...pub,
        category: inferPublicationCategory(pub)
    }));

    let filtered = categorizedPublications.slice();

    if (filter === 'first-author') {
        filtered = filtered.filter(pub => pub.isFirstAuthor === true);
        if (filterIndicator) {
            filterIndicator.textContent = '(First Author)';
        }
    } else if (filter === 'accepted') {
        filtered = filtered.filter(pub => String(pub.type || '').toLowerCase() === 'accepted');
        if (filterIndicator) {
            filterIndicator.textContent = '(Accepted)';
        }
    } else if (isResearchCategoryFilter(filter)) {
        filtered = filtered.filter(pub => pub.category === filter);
        if (filterIndicator) {
            const meta = getPublicationCategoryMeta(filter);
            filterIndicator.textContent = `(${meta.label}: ${meta.fullLabel})`;
        }
    } else if (filterIndicator) {
        filterIndicator.textContent = '';
    }

    updateFilterButtons(filter);
    setupPublicationKeyboardShortcuts();
    renderAllPublications(container, filtered);
}

function renderAllPublications(container, publications) {
    container.innerHTML = '';

    if (!publications.length) {
        container.innerHTML = '<p class="empty-state">No publications found for this filter.</p>';
        return;
    }

    const grouped = new Map();

    publications
        .slice()
        .sort(compareAllPublications)
        .forEach(pub => {
            const yearLabel = getYearLabel(pub);
            if (!grouped.has(yearLabel)) {
                grouped.set(yearLabel, []);
            }
            grouped.get(yearLabel).push(pub);
        });

    Array.from(grouped.entries()).forEach(([year, items]) => {
        const group = document.createElement('div');
        group.className = 'pub-year-group';

        const header = document.createElement('h3');
        header.className = 'pub-year-header';
        header.textContent = year;
        group.appendChild(header);

        const list = document.createElement('ul');
        list.className = 'pub-list-ul';
        items.forEach(pub => {
            list.appendChild(createPublicationItem(pub));
        });

        group.appendChild(list);
        container.appendChild(group);
    });
}

function createPublicationItem(pub) {
    const item = document.createElement('li');
    item.className = 'pub-list-item with-thumbnail-expanded';

    const content = document.createElement('div');
    content.className = 'pub-content-wrapper';

    const headerLogos = getPublicationHeaderLogoEntries(pub);
    if (headerLogos.length > 0) {
        content.appendChild(buildPublicationHeaderLogos(headerLogos));
    }

    const line1 = document.createElement('div');
    line1.className = 'pub-line-1';

    const title = document.createElement('span');
    title.className = 'pub-title-text';
    title.textContent = pub.displayTitle || pub.title || 'Untitled Publication';
    line1.appendChild(title);

    content.appendChild(line1);

    const line2 = document.createElement('div');
    line2.className = 'pub-line-2';
    line2.innerHTML = pub.authors || '';
    content.appendChild(line2);

    const line3 = document.createElement('div');
    line3.className = 'pub-line-3';

    const venueFullName = getVenueFullName(pub.venue, pub.year);
    const venueShortName = getVenueShortName(pub.venue, pub.year);
    const venueText = venueFullName || pub.venue || 'Preprint';

    const venueNameSpan = document.createElement('span');
    venueNameSpan.textContent = venueText;
    line3.appendChild(venueNameSpan);

    if (shouldShowVenueTag(pub.venue, venueFullName, venueShortName)) {
        const venueTag = document.createElement('span');
        venueTag.className = 'pub-venue-tag pub-venue-inline-tag';
        venueTag.textContent = venueShortName;

        const lowerVenue = venueShortName.toLowerCase();
        if (lowerVenue.includes('under review') || lowerVenue.includes('preprint') || lowerVenue.includes('arxiv')) {
            venueTag.classList.add('tag-under-review');
        } else {
            venueTag.classList.add('tag-conference');
        }

        line3.appendChild(venueTag);
    }

    const badgeText = getHighlightBadge(pub.highlight);
    if (badgeText) {
        const badge = document.createElement('span');
        badge.className = 'pub-badge-highlight';
        badge.textContent = badgeText;
        line3.appendChild(badge);
    }

    content.appendChild(line3);

    if (pub.tags && Array.isArray(pub.tags)) {
        const line4 = document.createElement('div');
        line4.className = 'pub-line-4';

        pub.tags.forEach(tag => {
            if (!tag || !tag.text) {
                return;
            }

            const label = tag.text === 'Paper' ? 'PDF' : (tag.text || 'Link');
            const usableLink = hasUsableLink(tag.link);

            const button = document.createElement(usableLink ? 'a' : 'span');
            button.className = 'pub-link-btn';
            button.textContent = label;

            if (usableLink) {
                button.href = normalizeAssetPath(tag.link);
                button.target = '_blank';
                button.rel = 'noopener noreferrer';
            } else {
                button.classList.add('is-placeholder');
                button.title = 'Replace "#" with a real link in data/publications.json';
            }

            line4.appendChild(button);
        });

        const categoryTag = createPublicationCategoryTag(pub.category);
        if (categoryTag) {
            line4.appendChild(categoryTag);
        }

        if (line4.children.length > 0) {
            content.appendChild(line4);
        }
    }

    item.appendChild(content);

    if (pub.thumbnail) {
        const thumbBox = document.createElement('div');
        thumbBox.className = 'pub-thumbnail-box';

        const thumbImg = document.createElement('img');
        if (String(pub.thumbnail).trim() === '#') {
            thumbImg.src = WHITE_THUMBNAIL_DATA_URI;
        } else {
            const preferredThumbnail = getPreferredThumbnail(pub.thumbnail, pub.demoGif || pub.demo);
            thumbImg.src = preferredThumbnail.primary;
            thumbImg.onerror = function() {
                if (this.src !== preferredThumbnail.fallback) {
                    this.onerror = null;
                    this.src = preferredThumbnail.fallback;
                }
            };
        }
        thumbImg.alt = `${pub.title || 'Publication'} preview`;
        thumbImg.loading = 'lazy';

        thumbBox.appendChild(thumbImg);
        item.appendChild(thumbBox);
    }

    return item;
}

function getPublicationHeaderLogoEntries(pub) {
    const entries = [];

    if (pub && Array.isArray(pub.logos)) {
        pub.logos.forEach(entry => {
            if (!entry) {
                return;
            }

            const src = entry.image || entry.src;
            if (!src) {
                return;
            }

            entries.push({
                src,
                alt: entry.alt || 'Logo',
                link: entry.link || entry.url
            });
        });
    } else {
        if (pub && pub.venueLogo) {
            entries.push({
                src: pub.venueLogo,
                alt: pub.venue ? `${pub.venue} logo` : 'Venue logo',
                link: pub.venueLogoLink
            });
        }

        if (pub && pub.methodLogo) {
            entries.push({
                src: pub.methodLogo,
                alt: pub.title ? `${pub.title} method logo` : 'Method logo',
                link: pub.methodLogoLink
            });
        }
    }

    return entries.slice(0, 2);
}

function buildPublicationHeaderLogos(entries) {
    const wrapper = document.createElement('div');
    wrapper.className = 'pub-header-logos';

    const list = document.createElement('ul');
    list.className = 'pub-header-logo-list';
    if (entries.length === 1) {
        list.classList.add('is-single');
    }

    entries.forEach(entry => {
        const li = document.createElement('li');
        li.className = 'pub-header-logo-item';

        const usableLink = hasUsableLink(entry.link);
        const link = document.createElement(usableLink ? 'a' : 'span');
        link.className = 'pub-header-logo-link';

        if (usableLink) {
            link.href = normalizeAssetPath(entry.link);
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }

        const img = document.createElement('img');
        img.className = 'pub-header-logo-img';
        img.loading = 'lazy';
        img.alt = entry.alt || 'Logo';
        img.src = normalizeAssetPath(entry.src);
        img.onerror = function() {
            li.remove();
        };

        link.appendChild(img);
        li.appendChild(link);
        list.appendChild(li);
    });

    wrapper.appendChild(list);
    return wrapper;
}

function renderNewsItems(newsData, container) {
    container.innerHTML = '';

    newsData.forEach(newsItem => {
        const newsElement = document.createElement('div');
        newsElement.className = 'news-item';

        const dateElement = document.createElement('span');
        dateElement.className = 'news-date';
        dateElement.textContent = newsItem.date || '';

        const contentElement = document.createElement('div');
        contentElement.className = 'news-content';

        const textSpan = document.createElement('span');
        textSpan.innerHTML = '🎉 ' + (newsItem.content || '');
        contentElement.appendChild(textSpan);

        if (Array.isArray(newsItem.links)) {
            newsItem.links.forEach(link => {
                const space = document.createTextNode(' ');
                contentElement.appendChild(space);

                const anchor = document.createElement('a');
                anchor.href = normalizeAssetPath(link.url || '#');
                anchor.textContent = link.text || 'Link';
                if (shouldOpenInNewTab(anchor.getAttribute('href'))) {
                    anchor.target = '_blank';
                    anchor.rel = 'noopener noreferrer';
                }
                contentElement.appendChild(anchor);
            });
        }

        newsElement.appendChild(dateElement);
        newsElement.appendChild(contentElement);
        container.appendChild(newsElement);
    });
}

function renderHonorsItems(honorsData, container) {
    container.innerHTML = '';

    honorsData.forEach(honorItem => {
        const honorElement = document.createElement('div');
        honorElement.className = 'honor-item';

        const yearElement = document.createElement('div');
        yearElement.className = 'honor-year';
        yearElement.textContent = honorItem.date || '';

        const contentElement = document.createElement('div');
        contentElement.className = 'honor-content';

        const titleElement = document.createElement('h3');
        titleElement.textContent = honorItem.title || '';
        contentElement.appendChild(titleElement);

        const descElement = document.createElement('p');
        if (honorItem.description) {
            descElement.innerHTML = honorItem.description;
        } else {
            descElement.textContent = honorItem.org || '';
        }
        contentElement.appendChild(descElement);

        honorElement.appendChild(yearElement);
        honorElement.appendChild(contentElement);
        container.appendChild(honorElement);
    });
}

function compareFeaturedPublications(a, b) {
    const orderA = a.featuredOrder ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.featuredOrder ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) {
        return orderA - orderB;
    }
    return compareAllPublications(a, b);
}

function compareAllPublications(a, b) {
    const yearA = getComparableYear(a);
    const yearB = getComparableYear(b);
    if (yearA !== yearB) {
        return yearB - yearA;
    }

    const acceptedA = String(a.type || '').toLowerCase() === 'accepted' ? 1 : 0;
    const acceptedB = String(b.type || '').toLowerCase() === 'accepted' ? 1 : 0;
    if (acceptedA !== acceptedB) {
        return acceptedB - acceptedA;
    }

    const orderA = a.featuredOrder ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.featuredOrder ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) {
        return orderA - orderB;
    }

    return String(a.title || '').localeCompare(String(b.title || ''));
}

function getComparableYear(pub) {
    const parsedYear = parseInt(pub.year, 10);
    if (!Number.isNaN(parsedYear)) {
        return parsedYear;
    }
    return String(pub.type || '').toLowerCase() === 'accepted' ? 0 : 9999;
}

function getYearLabel(pub) {
    const parsedYear = parseInt(pub.year, 10);
    if (!Number.isNaN(parsedYear)) {
        return String(parsedYear);
    }
    return 'Preprints / Under Review';
}

function getPublicationFilter() {
    const params = new URLSearchParams(window.location.search);
    return params.get('filter') || 'all';
}

function updateFilterButtons(filter) {
    document.querySelectorAll('.filter-link').forEach(link => {
        link.classList.remove('active');
    });

    if (filter === 'first-author') {
        const element = document.getElementById('filter-first');
        if (element) {
            element.classList.add('active');
        }
    } else if (filter === 'accepted') {
        const element = document.getElementById('filter-accepted');
        if (element) {
            element.classList.add('active');
        }
    } else if (isResearchCategoryFilter(filter)) {
        const element = document.getElementById(`filter-${filter}`);
        if (element) {
            element.classList.add('active');
        }
    } else {
        const element = document.getElementById('filter-all');
        if (element) {
            element.classList.add('active');
        }
    }
}

function getHighlightBadge(highlightText) {
    const text = String(highlightText || '').toLowerCase();
    if (text.includes('oral')) {
        return 'Oral';
    }
    if (text.includes('spotlight')) {
        return 'Spotlight';
    }
    if (text.includes('highlight')) {
        return 'Highlight';
    }
    if (text.includes('best')) {
        return 'Best Paper Award';
    }
    return '';
}

function inferPublicationCategory(pub) {
    const explicitCategory = String((pub && pub.category) || '').toLowerCase();
    if (isResearchCategoryFilter(explicitCategory)) {
        return explicitCategory;
    }

    const title = String((pub && (pub.displayTitle || pub.title)) || '').trim();
    const override = PUBLICATION_CATEGORY_OVERRIDES[title];
    if (override) {
        return override;
    }

    const normalizedTitle = title.toLowerCase();

    if (/(generation|generate|synthesis|editing|crafter)/.test(normalizedTitle)) {
        return 'gen';
    }

    if (/(restoration|dehazing|dehazer|despeckling|enhancement|enhancer|low-light|low visibility|low-visibility|scene recovery|hazy|rainy|obstructions|visibility|image restoration|despeckl|degradation)/.test(normalizedTitle)) {
        return 'pho';
    }

    return 'und';
}

function getPublicationCategoryMeta(category) {
    return PUBLICATION_CATEGORY_META[category] || PUBLICATION_CATEGORY_META.und;
}

function isResearchCategoryFilter(filter) {
    return Object.prototype.hasOwnProperty.call(PUBLICATION_CATEGORY_META, filter);
}

function createPublicationCategoryTag(category) {
    if (!isResearchCategoryFilter(category)) {
        return null;
    }

    const meta = getPublicationCategoryMeta(category);
    const tag = document.createElement('span');
    tag.className = `pub-category-tag ${meta.tagClass}`;
    tag.title = meta.fullLabel;
    tag.style.cssText = getPublicationCategoryInlineStyle(meta);

    const text = document.createElement('span');
    text.textContent = meta.label;
    tag.appendChild(text);
    return tag;
}

function getPublicationCategoryInlineStyle(meta) {
    return [
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'height:1.3rem',
        'min-width:3.15rem',
        'padding:0 0.7rem',
        'border-radius:9999px',
        'box-sizing:border-box',
        'line-height:1',
        meta && meta.inlineStyle ? meta.inlineStyle : ''
    ].join(';');
}

function setupPublicationKeyboardShortcuts() {
    if (window.__publicationShortcutsBound) {
        return;
    }

    if (!document.getElementById('all-publications-container')) {
        return;
    }

    window.__publicationShortcutsBound = true;
    document.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
            return;
        }

        const target = event.target;
        const tagName = target && target.tagName ? target.tagName.toLowerCase() : '';
        const isEditable = target && (target.isContentEditable || tagName === 'input' || tagName === 'textarea' || tagName === 'select');
        if (isEditable) {
            return;
        }

        const key = String(event.key || '').toLowerCase();
        const shortcutMap = {
            a: 'all',
            u: 'und',
            g: 'gen',
            p: 'pho'
        };

        const nextFilter = shortcutMap[key];
        if (!nextFilter) {
            return;
        }

        event.preventDefault();
        navigateToPublicationFilter(nextFilter);
    });
}

function navigateToPublicationFilter(filter) {
    const url = new URL(window.location.href);
    if (filter === 'all') {
        url.searchParams.delete('filter');
    } else {
        url.searchParams.set('filter', filter);
    }
    window.location.href = url.toString();
}

function getPreferredThumbnail(thumbnailPath, demoPath) {
    const normalizedThumbnail = normalizeAssetPath(thumbnailPath);
    const normalizedDemo = normalizeAssetPath(demoPath);

    if (hasUsableLink(normalizedDemo)) {
        return {
            primary: normalizedDemo,
            fallback: normalizedThumbnail
        };
    }

    return {
        primary: normalizedThumbnail,
        fallback: normalizedThumbnail
    };
}

function getVenueShortName(venueStr, year) {
    if (!venueStr) {
        return 'Preprint';
    }

    let revisionSuffix = '';
    if (venueStr.toLowerCase().includes('major revision')) {
        revisionSuffix = ', Major';
    } else if (venueStr.toLowerCase().includes('minor revision')) {
        revisionSuffix = ', Minor';
    }

    let s = venueStr.replace(/\d{4}/g, '').trim();
    let suffix = '';

    const conferences = ['ICMLC', 'NeurIPS', 'CVPRW', 'CVPR', 'ICCV', 'ECCV', 'AAAIW', 'AAAI', 'ICML', 'ICLR', 'GLOBECOM', 'INFOCOM', 'MOBICOM', 'EUC', 'ITSC'];
    for (const conf of conferences) {
        if (s.includes(conf)) {
            if (year) {
                const yearStr = String(year);
                if (yearStr.length === 4) {
                    suffix = "'" + yearStr.substring(2);
                }
            }
            return conf + suffix + revisionSuffix;
        }
    }

    if (s.toLowerCase().includes('arxiv')) {
        return 'ArXiv' + revisionSuffix;
    }

    if (s.includes('Access')) return 'Access' + revisionSuffix;
    if (s.includes('TDSC')) return 'IEEE TDSC' + revisionSuffix;
    if (s.includes('CAEE')) return 'CAEE' + revisionSuffix;
    if (s.includes('TIM')) return 'IEEE TIM' + revisionSuffix;
    if (s.includes('TITS')) return 'IEEE TITS' + revisionSuffix;
    if (s.includes('TIV')) return 'IEEE TIV' + revisionSuffix;
    if (s.includes('TVT')) return 'IEEE TVT' + revisionSuffix;
    if (s.includes('OE')) return 'OE' + revisionSuffix;
    if (s.includes('JAT')) return 'JAT' + revisionSuffix;
    if (s.includes('TII')) return 'IEEE TII' + revisionSuffix;
    if (s.includes('JON')) return 'JON' + revisionSuffix;
    if (s.includes('KBS')) return 'KBS' + revisionSuffix;
    if (s.includes('SPL')) return 'IEEE SPL' + revisionSuffix;
    if (s.includes('TMC')) return 'IEEE TMC' + revisionSuffix;
    if (s.includes('JSAC')) return 'IEEE JSAC' + revisionSuffix;
    if (s.includes('TGCN')) return 'IEEE TGCN' + revisionSuffix;
    if (s.includes('LNET')) return 'IEEE LNET' + revisionSuffix;
    if (s.includes('TNSE')) return 'IEEE TNSE' + revisionSuffix;
    if (s.includes('IOTJ') || s.includes('IoTJ')) return 'IEEE IoTJ' + revisionSuffix;
    if (s.includes('TAI')) return 'IEEE TAI' + revisionSuffix;

    return s || 'Preprint';
}

function getVenueFullName(venueStr) {
    if (!venueStr) {
        return '';
    }

    const s = venueStr.replace(/\d{4}/g, '').trim();

    if (s.includes('TDSC')) return 'IEEE Transactions on Dependable and Secure Computing';
    if (s.includes('TMC')) return 'IEEE Transactions on Mobile Computing';
    if (s.includes('JSAC')) return 'IEEE Journal on Selected Areas in Communications';
    if (s.includes('TGCN')) return 'IEEE Transactions on Green Communications and Networking';
    if (s.includes('TITS')) return 'IEEE Transactions on Intelligent Transportation Systems';
    if (s.includes('TAI')) return 'IEEE Transactions on Artificial Intelligence';
    if (s.includes('OE')) return 'Ocean Engineering';
    if (s.includes('Access')) return 'IEEE Access';
    if (s.includes('JON')) return 'The Journal of Navigation';
    if (s.includes('KBS')) return 'Knowledge-Base Systems';
    if (s.includes('SPL')) return 'IEEE Signal Processing Letters';
    if (s.includes('TIV')) return 'IEEE Transactions on Intelligent Vehicles';
    if (s.includes('TVT')) return 'IEEE Transactions on Vehicle Technology';
    if (s.includes('TIM')) return 'IEEE Transactions on Instrumentation and Measurement';
    if (s.includes('TII')) return 'IEEE Transactions on Industrial Informatics';
    if (s.includes('TNSE')) return 'IEEE Transactions on Network Science and Engineering';
    if (s.includes('IoTJ') || s.includes('IOTJ')) return 'IEEE Internet of Things Journal';
    if (s.includes('LNET') || s.includes('LNet')) return 'IEEE Networking Letters';
    if (s.includes('CAEE')) return 'Computers and Electrical Engineering';
    if (s.includes('JAT')) return 'Journal of Advanced Transportation';

    if (s.includes('ICMLC')) return 'International Conference on Machine Learning and Computing';
    if (s.includes('NeurIPS')) return 'Annual Conference on Neural Information Processing Systems';
    if (s.includes('ICML')) return 'International Conference on Machine Learning';
    if (s.includes('ICLR')) return 'International Conference on Learning Representations';
    if (s.includes('CVPRW')) return 'IEEE/CVF Conference on Computer Vision and Pattern Recognition Workshop';
    if (s.includes('CVPR')) return 'IEEE/CVF Conference on Computer Vision and Pattern Recognition';
    if (s.includes('ICCV')) return 'IEEE/CVF International Conference on Computer Vision';
    if (s.includes('ECCV')) return 'European Conference on Computer Vision';
    if (s.includes('AAAIW')) return 'AAAI Conference on Artificial Intelligence Workshop';
    if (s.includes('AAAI')) return 'AAAI Conference on Artificial Intelligence';
    if (s.includes('GLOBECOM')) return 'IEEE Global Communications Conference';
    if (s.includes('INFOCOM')) return 'IEEE International Conference on Computer Communications';
    if (s.includes('MOBICOM')) return 'Annual International Conference on Mobile Computing and Networking';
    if (s.includes('EUC')) return 'IEEE International Conference on Embedded and Ubiquitous Computing';
    if (s.includes('ITSC')) return 'International Conference on Intelligent Transportation Systems';

    if (s.toLowerCase().includes('arxiv')) return 'arXiv preprint';

    return s;
}

function shouldShowVenueTag(venueStr, fullVenueName, venueShort) {
    if (!venueShort) {
        return false;
    }

    const shortLower = venueShort.toLowerCase().trim();
    const fullLower = String(fullVenueName || '').toLowerCase().trim();

    if (!fullLower || shortLower === fullLower) {
        return false;
    }

    if (venueStr && venueStr.toLowerCase().includes('under review')) {
        return false;
    }

    return true;
}

function getDataPath(fileName) {
    return window.location.pathname.includes('/pages/') ? `../data/${fileName}` : `data/${fileName}`;
}

function normalizeAssetPath(path) {
    if (!path) {
        return path;
    }

    if (/^(https?:|mailto:|tel:|#)/i.test(path)) {
        return path;
    }

    if (window.location.pathname.includes('/pages/') && !path.startsWith('../')) {
        return `../${path}`;
    }

    return path;
}

function hasUsableLink(path) {
    return Boolean(path) && path !== '#';
}

function handleJsonResponse(response) {
    if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
    }
    return response.json();
}

function makeAllLinksOpenInNewTab() {
    document.querySelectorAll('a').forEach(link => {
        const href = link.getAttribute('href');
        if (shouldOpenInNewTab(href)) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
    });
}

function shouldOpenInNewTab(href) {
    if (!href) {
        return false;
    }
    if (href.startsWith('#')) {
        return false;
    }
    if (href.startsWith('../') || href.startsWith('./')) {
        return false;
    }
    if (/^[a-zA-Z]:\\/.test(href)) {
        return false;
    }
    if (href.endsWith('.html')) {
        return false;
    }
    return true;
}

function setupLinkObserver() {
    if (!document.body) {
        return;
    }

    const observer = new MutationObserver(mutations => {
        let shouldRefreshLinks = false;

        for (const mutation of mutations) {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                shouldRefreshLinks = true;
                break;
            }
        }

        if (shouldRefreshLinks) {
            makeAllLinksOpenInNewTab();
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}
