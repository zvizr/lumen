/**
 * Lumen - Device Preview Tool
 * Main Application JavaScript
 */

// ==========================================================================
// Device Configurations
// ==========================================================================

const devices = {
    desktop: [
        { name: '4K UHD', width: 3840, height: 2160, scale: 0.15 },
        { name: 'Full HD', width: 1920, height: 1080, scale: 0.28 },
        { name: 'Desktop Large', width: 1440, height: 900, scale: 0.333 },
        { name: 'Desktop', width: 1280, height: 800, scale: 0.333 },
        { name: 'Desktop Small', width: 1024, height: 768, scale: 0.333 },
    ],
    tablet: [
        { name: 'iPad Pro 12.9"', width: 1024, height: 1366, scale: 0.25 },
        { name: 'iPad Air', width: 820, height: 1180, scale: 0.28 },
        { name: 'iPad Mini', width: 768, height: 1024, scale: 0.333 },
        { name: 'iPad Landscape', width: 1024, height: 768, scale: 0.333 },
    ],
    mobile: [
        { name: 'iPhone 14 Pro Max', width: 430, height: 932, scale: 0.5, inches: '6.7"' },
        { name: 'iPhone 14 Pro', width: 393, height: 852, scale: 0.5, inches: '6.1"' },
        { name: 'iPhone SE', width: 375, height: 667, scale: 0.5, inches: '4.7"' },
        { name: 'Android Large', width: 412, height: 915, scale: 0.5, inches: '6.7"' },
        { name: 'Android', width: 360, height: 800, scale: 0.5, inches: '6.3"' },
        { name: 'Android Small', width: 320, height: 568, scale: 0.5, inches: '4.7"' },
    ]
};

// ==========================================================================
// State
// ==========================================================================

let currentUrl = '';
let currentZoom = 1;
let labelsHidden = false;
let expandedZoom = 0.75;
let expandedDevice = null;
let isLightMode = false;
let suggestionDismissed = false;

// ==========================================================================
// DOM Elements
// ==========================================================================

const urlForm = document.getElementById('urlForm');
const urlInput = document.getElementById('urlInput');
const folderInput = document.getElementById('folderInput');
const emptyState = document.getElementById('emptyState');
const devicesContainer = document.getElementById('devicesContainer');
const zoomLabel = document.getElementById('zoomLabel');
const toast = document.getElementById('toast');
const recentUrls = document.getElementById('recentUrls');
const recentList = document.getElementById('recentList');
const dropZone = document.getElementById('dropZone');
const themeSuggestion = document.getElementById('themeSuggestion');
const themeToggle = document.getElementById('themeToggle');
const expandedOverlay = document.getElementById('expandedOverlay');
const expandedFrame = document.getElementById('expandedFrame');
const expandedDeviceName = document.getElementById('expandedDeviceName');
const expandedDeviceSize = document.getElementById('expandedDeviceSize');
const expandedZoomInput = document.getElementById('expandedZoomInput');

// ==========================================================================
// Initialization
// ==========================================================================

loadRecentUrls();

// ==========================================================================
// Form Handling
// ==========================================================================

urlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    let url = urlInput.value.trim();

    if (!url) return;

    // If we already have a blob URL loaded (local file), just refresh
    if (currentUrl && currentUrl.startsWith('blob:')) {
        renderDevices();
        return;
    }

    // Handle local file paths
    if (url.startsWith('/') || url.match(/^[A-Za-z]:\\/)) {
        url = 'file://' + url;
    } else if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('file://') && !url.startsWith('blob:')) {
        url = 'https://' + url;
    }

    // Prevent loading Lumen itself
    if (url === window.location.href || url.includes('lumen') && url.endsWith('index.html')) {
        showToast('Cannot preview Lumen inside itself');
        return;
    }

    urlInput.value = url;
    currentUrl = url;
    saveRecentUrl(url);
    renderDevices();
});

// ==========================================================================
// Folder Handling
// ==========================================================================

folderInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
        loadProjectFolder(files);
    }
});

async function loadProjectFolder(files) {
    showToast('Loading project folder...');

    // Build a file map for quick lookup
    const fileMap = new Map();
    files.forEach(file => {
        // Get relative path from webkitRelativePath
        const relativePath = file.webkitRelativePath.split('/').slice(1).join('/');
        fileMap.set(relativePath, file);
        fileMap.set('./' + relativePath, file);
        // Also map just the filename for root-level files
        if (!relativePath.includes('/')) {
            fileMap.set(relativePath, file);
        }
    });

    // Find the main HTML file (index.html or first .html file)
    let htmlFile = null;
    let htmlPath = '';

    for (const [path, file] of fileMap) {
        if (path === 'index.html' || path === './index.html') {
            htmlFile = file;
            htmlPath = path;
            break;
        }
    }

    if (!htmlFile) {
        // Fall back to first HTML file
        for (const [path, file] of fileMap) {
            if (path.endsWith('.html') || path.endsWith('.htm')) {
                htmlFile = file;
                htmlPath = path;
                break;
            }
        }
    }

    if (!htmlFile) {
        showToast('No HTML file found in folder');
        return;
    }

    // Check if it's Lumen itself
    const htmlContent = await readFileAsText(htmlFile);
    if (htmlContent.includes('Lumen - Preview any site across devices') && htmlContent.includes('devicesContainer')) {
        showToast('Cannot preview Lumen inside itself');
        return;
    }

    // Process the HTML and bundle resources
    const bundledHtml = await bundleHtmlResources(htmlContent, fileMap);

    // Create blob URL
    const blob = new Blob([bundledHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);

    // Get folder name from first file's path
    const folderName = files[0].webkitRelativePath.split('/')[0];

    urlInput.value = folderName + '/';
    currentUrl = url;
    renderDevices();
    showToast(`Loaded: ${folderName}/`);
}

function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsText(file);
    });
}

function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function bundleHtmlResources(html, fileMap) {
    // Process CSS link tags
    html = await replaceAsync(html, /<link[^>]+rel=["']stylesheet["'][^>]*>/gi, async (match) => {
        const hrefMatch = match.match(/href=["']([^"']+)["']/i);
        if (!hrefMatch) return match;

        const href = hrefMatch[1];
        if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//')) {
            return match; // Keep external URLs
        }

        const file = fileMap.get(href) || fileMap.get('./' + href);
        if (file) {
            const css = await readFileAsText(file);
            // Process CSS for url() references
            const processedCss = await processCssUrls(css, href, fileMap);
            return `<style>/* ${href} */\n${processedCss}</style>`;
        }
        return match;
    });

    // Process script tags with src
    html = await replaceAsync(html, /<script[^>]+src=["']([^"']+)["'][^>]*><\/script>/gi, async (match, src) => {
        if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//')) {
            return match; // Keep external URLs
        }

        const file = fileMap.get(src) || fileMap.get('./' + src);
        if (file) {
            const js = await readFileAsText(file);
            return `<script>/* ${src} */\n${js}</script>`;
        }
        return match;
    });

    // Process img tags
    html = await replaceAsync(html, /<img[^>]+src=["']([^"']+)["'][^>]*>/gi, async (match, src) => {
        if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//') || src.startsWith('data:')) {
            return match;
        }

        const file = fileMap.get(src) || fileMap.get('./' + src);
        if (file) {
            const dataUrl = await readFileAsDataURL(file);
            return match.replace(src, dataUrl);
        }
        return match;
    });

    // Process source tags (for picture elements)
    html = await replaceAsync(html, /<source[^>]+srcset=["']([^"']+)["'][^>]*>/gi, async (match, srcset) => {
        if (srcset.startsWith('http://') || srcset.startsWith('https://') || srcset.startsWith('//')) {
            return match;
        }

        const file = fileMap.get(srcset) || fileMap.get('./' + srcset);
        if (file) {
            const dataUrl = await readFileAsDataURL(file);
            return match.replace(srcset, dataUrl);
        }
        return match;
    });

    // Process favicon
    html = await replaceAsync(html, /<link[^>]+rel=["'](?:shortcut )?icon["'][^>]*>/gi, async (match) => {
        const hrefMatch = match.match(/href=["']([^"']+)["']/i);
        if (!hrefMatch) return match;

        const href = hrefMatch[1];
        if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//') || href.startsWith('data:')) {
            return match;
        }

        const file = fileMap.get(href) || fileMap.get('./' + href);
        if (file) {
            const dataUrl = await readFileAsDataURL(file);
            return match.replace(href, dataUrl);
        }
        return match;
    });

    return html;
}

async function processCssUrls(css, cssPath, fileMap) {
    // Get the directory of the CSS file
    const cssDir = cssPath.includes('/') ? cssPath.substring(0, cssPath.lastIndexOf('/') + 1) : '';

    return await replaceAsync(css, /url\(["']?([^"')]+)["']?\)/gi, async (match, url) => {
        if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//') || url.startsWith('data:')) {
            return match;
        }

        // Resolve relative path from CSS file location
        let resolvedPath = url;
        if (!url.startsWith('/')) {
            resolvedPath = cssDir + url;
        }

        // Normalize path (handle ../)
        resolvedPath = normalizePath(resolvedPath);

        const file = fileMap.get(resolvedPath) || fileMap.get('./' + resolvedPath);
        if (file) {
            const dataUrl = await readFileAsDataURL(file);
            return `url("${dataUrl}")`;
        }
        return match;
    });
}

function normalizePath(path) {
    const parts = path.split('/');
    const result = [];
    for (const part of parts) {
        if (part === '..') {
            result.pop();
        } else if (part !== '.' && part !== '') {
            result.push(part);
        }
    }
    return result.join('/');
}

// Helper for async replace
async function replaceAsync(str, regex, asyncFn) {
    const promises = [];
    str.replace(regex, (match, ...args) => {
        const promise = asyncFn(match, ...args);
        promises.push(promise);
    });
    const results = await Promise.all(promises);
    return str.replace(regex, () => results.shift());
}

// ==========================================================================
// Drag and Drop
// ==========================================================================

let dragCounter = 0;

document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    if (e.dataTransfer.types.includes('Files')) {
        dropZone.classList.add('active');
    }
});

document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter === 0) {
        dropZone.classList.remove('active');
    }
});

document.addEventListener('dragover', (e) => {
    e.preventDefault();
});

document.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragCounter = 0;
    dropZone.classList.remove('active');

    const items = e.dataTransfer.items;

    // Check if it's a folder drop (using webkitGetAsEntry)
    if (items && items.length > 0) {
        const firstItem = items[0];
        if (firstItem.webkitGetAsEntry) {
            const entry = firstItem.webkitGetAsEntry();
            if (entry && entry.isDirectory) {
                // It's a folder - read all files
                showToast('Loading folder...');
                const files = await readDirectoryFiles(entry);
                if (files.length > 0) {
                    loadProjectFolder(files);
                    return;
                }
            }
        }
    }

    // Single file drop - wrap in folder structure
    const file = e.dataTransfer.files[0];
    if (file && (file.name.endsWith('.html') || file.name.endsWith('.htm'))) {
        // Create a fake folder structure for single file
        Object.defineProperty(file, 'webkitRelativePath', {
            value: 'dropped/' + file.name
        });
        loadProjectFolder([file]);
    } else {
        showToast('Drop an HTML file or project folder');
    }
});

// Read all files from a directory entry recursively
async function readDirectoryFiles(dirEntry, path = '') {
    const files = [];

    const readEntries = (dirReader) => {
        return new Promise((resolve, reject) => {
            dirReader.readEntries(resolve, reject);
        });
    };

    const getFile = (fileEntry) => {
        return new Promise((resolve, reject) => {
            fileEntry.file((file) => {
                // Add webkitRelativePath to match folder input behavior
                Object.defineProperty(file, 'webkitRelativePath', {
                    value: path + file.name
                });
                resolve(file);
            }, reject);
        });
    };

    const dirReader = dirEntry.createReader();
    let entries = await readEntries(dirReader);

    // Keep reading until no more entries (Chrome returns max 100 at a time)
    while (entries.length > 0) {
        for (const entry of entries) {
            const entryPath = path ? path + '/' + entry.name : dirEntry.name + '/' + entry.name;
            if (entry.isFile) {
                const file = await getFile(entry);
                Object.defineProperty(file, 'webkitRelativePath', {
                    value: entryPath
                });
                files.push(file);
            } else if (entry.isDirectory) {
                const subFiles = await readDirectoryFiles(entry, entryPath);
                files.push(...subFiles);
            }
        }
        entries = await readEntries(dirReader);
    }

    return files;
}

// ==========================================================================
// Blocked iframe detection
// ==========================================================================

function checkIfBlocked(iframe, blockedEl) {
    // Local files (blob URLs) are never blocked
    if (currentUrl.startsWith('blob:') || currentUrl.startsWith('file://')) {
        blockedEl.classList.remove('visible');
        return;
    }

    try {
        // Try to access iframe content (only works for same-origin)
        const doc = iframe.contentDocument || iframe.contentWindow.document;

        // If we can access it and it has content, definitely not blocked
        if (doc && doc.body && doc.body.innerHTML.length > 0) {
            blockedEl.classList.remove('visible');
            return;
        }

        // If body exists but is completely empty, likely blocked
        if (doc && doc.body && doc.body.innerHTML.length === 0) {
            blockedEl.classList.add('visible');
            return;
        }
    } catch (e) {
        // Cross-origin error - we can't verify content
        // Only mark as blocked if we can definitively detect it
        try {
            const win = iframe.contentWindow;
            try {
                const loc = win.location.href;
                // If location is about:blank, it's definitely blocked
                if (loc === 'about:blank') {
                    blockedEl.classList.add('visible');
                    return;
                }
            } catch (locError) {
                // Can't read location - this is normal for cross-origin
                // Don't mark as blocked - assume it loaded successfully
                blockedEl.classList.remove('visible');
                return;
            }
            // If we got here, content loaded
            blockedEl.classList.remove('visible');
        } catch (winError) {
            // Can't even access contentWindow - likely blocked
            blockedEl.classList.add('visible');
        }
    }
}

// ==========================================================================
// Device Rendering
// ==========================================================================

function renderDevices() {
    if (!currentUrl) return;

    emptyState.style.display = 'none';
    devicesContainer.style.display = 'block';

    renderDeviceCategory('desktopDevices', devices.desktop);
    renderDeviceCategory('tabletDevices', devices.tablet);
    renderDeviceCategory('mobileDevices', devices.mobile);

    showToast('Loading previews...');
}

function renderDeviceCategory(containerId, deviceList) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    deviceList.forEach(device => {
        const scaledWidth = Math.round(device.width * device.scale * currentZoom);
        const scaledHeight = Math.round(device.height * device.scale * currentZoom);

        // Build device element structure safely (no user input in this template)
        const deviceEl = document.createElement('div');
        deviceEl.className = 'device';
        deviceEl.innerHTML = `
            <div class="device-frame">
                <div class="device-screen" style="width: ${scaledWidth}px; height: ${scaledHeight}px;">
                    <div class="device-loading">
                        <div class="spinner"></div>
                    </div>
                    <div class="device-blocked" title="This viewport is blocked by the site's security policy">
                        <div class="device-blocked-icon">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                                <line x1="12" y1="9" x2="12" y2="13"/>
                                <line x1="12" y1="17" x2="12.01" y2="17"/>
                            </svg>
                        </div>
                        <span>Blocked</span>
                    </div>
                    <button class="device-expand-btn" title="Expand">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="15 3 21 3 21 9"/>
                            <polyline points="9 21 3 21 3 15"/>
                            <line x1="21" y1="3" x2="14" y2="10"/>
                            <line x1="3" y1="21" x2="10" y2="14"/>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="device-label">
                <div class="device-name"></div>
                <div class="device-size"></div>
            </div>
        `;

        // Set text content safely (escapes HTML)
        deviceEl.querySelector('.device-name').textContent = device.name;
        deviceEl.querySelector('.device-size').textContent =
            `${device.width} x ${device.height}${device.inches ? ` · ${device.inches}` : ''}`;

        // Create iframe programmatically (prevents URL injection)
        const iframe = document.createElement('iframe');
        iframe.src = currentUrl;
        iframe.style.cssText = `width: ${device.width}px; height: ${device.height}px; transform: scale(${device.scale * currentZoom});`;

        // Insert iframe before the expand button
        const screen = deviceEl.querySelector('.device-screen');
        const expandBtn = deviceEl.querySelector('.device-expand-btn');
        screen.insertBefore(iframe, expandBtn);

        // Get references
        const loading = deviceEl.querySelector('.device-loading');
        const blocked = deviceEl.querySelector('.device-blocked');

        // Handle iframe load
        iframe.addEventListener('load', () => {
            loading.style.display = 'none';

            // Wait longer before checking - give content time to render
            setTimeout(() => {
                checkIfBlocked(iframe, blocked);
            }, 1500);
        });

        // Handle iframe error - definitely blocked
        iframe.addEventListener('error', () => {
            loading.style.display = 'none';
            blocked.classList.add('visible');
        });

        // Long timeout for iframes that never fire load/error
        setTimeout(() => {
            if (loading.style.display !== 'none') {
                loading.style.display = 'none';
                // Don't auto-mark as blocked - just hide loading
                // The site might still be loading slowly
            }
        }, 10000);

        // Add click handler to expand device
        expandBtn.addEventListener('click', () => expandDevice(device));

        container.appendChild(deviceEl);
    });
}

// ==========================================================================
// Zoom Controls
// ==========================================================================

function adjustZoom(delta) {
    currentZoom = Math.max(0.5, Math.min(1.5, currentZoom + delta));
    zoomLabel.textContent = Math.round(currentZoom * 100) + '%';
    if (currentUrl) {
        renderDevices();
    }
}

// ==========================================================================
// Refresh
// ==========================================================================

function refreshAll() {
    document.querySelectorAll('.device-screen iframe').forEach(iframe => {
        const loading = iframe.previousElementSibling;
        if (loading) loading.style.display = 'flex';
        iframe.src = iframe.src;
    });
    showToast('Refreshing all previews...');
}

// ==========================================================================
// Open Full Size
// ==========================================================================

function openFullSize() {
    if (currentUrl) {
        window.open(currentUrl, '_blank');
    }
}

// ==========================================================================
// Recent URLs
// ==========================================================================

function isValidWebUrl(url) {
    if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
    try {
        const parsed = new URL(url);
        return parsed.hostname.includes('.') && !parsed.hostname.endsWith('.html') && !parsed.hostname.endsWith('.htm');
    } catch {
        return false;
    }
}

function loadRecentUrls() {
    let urls;
    try {
        urls = JSON.parse(localStorage.getItem('lumen_recentUrls') || '[]');
    } catch (e) {
        urls = [];
        localStorage.removeItem('lumen_recentUrls');
    }
    urls = urls.filter(isValidWebUrl);
    localStorage.setItem('lumen_recentUrls', JSON.stringify(urls));

    if (urls.length > 0) {
        document.getElementById('recentLabel').style.display = 'block';
        recentUrls.style.display = 'block';
        recentList.innerHTML = '';
        urls.forEach(url => {
            const item = document.createElement('div');
            item.className = 'recent-item';
            item.textContent = url;
            item.addEventListener('click', () => loadUrl(url));
            recentList.appendChild(item);
        });
    }
}

function saveRecentUrl(url) {
    if (!isValidWebUrl(url)) {
        return;
    }
    let urls = JSON.parse(localStorage.getItem('lumen_recentUrls') || '[]');
    urls = urls.filter(u => u !== url);
    urls.unshift(url);
    urls = urls.slice(0, 5);
    localStorage.setItem('lumen_recentUrls', JSON.stringify(urls));
}

function loadUrl(url) {
    urlInput.value = url;
    currentUrl = url;
    renderDevices();
}

// ==========================================================================
// Labels Toggle
// ==========================================================================

function toggleLabels() {
    labelsHidden = !labelsHidden;
    document.body.classList.toggle('hide-labels', labelsHidden);
    document.getElementById('labelsToggle').classList.toggle('active', !labelsHidden);
    showToast(labelsHidden ? 'Labels hidden' : 'Labels visible');
}

// ==========================================================================
// Theme Toggle
// ==========================================================================

function toggleTheme() {
    isLightMode = !isLightMode;
    document.body.classList.toggle('light-mode', isLightMode);
    themeToggle.classList.toggle('active', isLightMode);
    themeToggle.querySelector('span').textContent = isLightMode ? 'Dark' : 'Light';

    // Update icon
    const icon = document.getElementById('themeIcon');
    if (isLightMode) {
        icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    } else {
        icon.innerHTML = '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
    }

    showToast(isLightMode ? 'Light mode' : 'Dark mode');
}

function showThemeSuggestion() {
    if (suggestionDismissed || isLightMode) return;
    themeSuggestion.classList.add('visible');
}

function hideThemeSuggestion() {
    suggestionDismissed = true;
    themeSuggestion.classList.remove('visible');
}

// ==========================================================================
// Toast Notifications
// ==========================================================================

function showToast(message) {
    toast.textContent = message;
    toast.classList.add('visible');
    setTimeout(() => {
        toast.classList.remove('visible');
    }, 2000);
}

// ==========================================================================
// Expanded View
// ==========================================================================

function expandDevice(device) {
    expandedDevice = device;
    expandedZoom = 0.75;

    expandedDeviceName.textContent = device.name;
    expandedDeviceSize.textContent = `${device.width} x ${device.height}${device.inches ? ` · ${device.inches}` : ''}`;
    expandedZoomInput.value = Math.round(expandedZoom * 100) + '%';

    renderExpandedFrame();
    expandedOverlay.classList.add('visible');
}

function renderExpandedFrame() {
    if (!expandedDevice) return;

    const scaledWidth = Math.round(expandedDevice.width * expandedZoom);
    const scaledHeight = Math.round(expandedDevice.height * expandedZoom);

    expandedFrame.style.width = scaledWidth + 'px';
    expandedFrame.style.height = scaledHeight + 'px';
    expandedFrame.innerHTML = '';

    // Create iframe programmatically (prevents URL injection)
    const iframe = document.createElement('iframe');
    iframe.src = currentUrl;
    iframe.style.cssText = `width: ${expandedDevice.width}px; height: ${expandedDevice.height}px; transform: scale(${expandedZoom}); transform-origin: top left;`;
    expandedFrame.appendChild(iframe);
}

function adjustExpandedZoom(delta) {
    expandedZoom = Math.max(0.1, Math.min(2, expandedZoom + delta));
    expandedZoomInput.value = Math.round(expandedZoom * 100) + '%';
    renderExpandedFrame();
}

function setExpandedZoom(value) {
    const parsed = parseFloat(value.replace('%', ''));
    if (!isNaN(parsed) && parsed > 0) {
        expandedZoom = Math.max(0.1, Math.min(2, parsed / 100));
        expandedZoomInput.value = Math.round(expandedZoom * 100) + '%';
        renderExpandedFrame();
    } else {
        expandedZoomInput.value = Math.round(expandedZoom * 100) + '%';
    }
}

function closeExpanded() {
    expandedOverlay.classList.remove('visible');
    expandedDevice = null;
    expandedFrame.innerHTML = '';
}

// ==========================================================================
// Keyboard Shortcuts
// ==========================================================================

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && expandedOverlay.classList.contains('visible')) {
        closeExpanded();
    }
});

// ==========================================================================
// Overlay Click Handler
// ==========================================================================

expandedOverlay.addEventListener('click', (e) => {
    if (e.target === expandedOverlay) {
        closeExpanded();
    }
});
