document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------------------------
    // 1. STATE MANAGEMENT
    // ----------------------------------------------------------------------
    let releaseNotes = [];        // Raw parsed release notes from API
    let selectedUpdates = new Map(); // Map of uniqueId -> {date, link, type, text}
    let searchTerm = "";
    let selectedCategory = "all";
    
    // SVG Progress ring circumference
    const RING_CIRCUMFERENCE = 88;

    // ----------------------------------------------------------------------
    // 2. DOM ELEMENTS
    // ----------------------------------------------------------------------
    const btnRefresh = document.getElementById('btn-refresh');
    const refreshIcon = document.getElementById('refresh-icon');
    const statusText = document.getElementById('status-text');
    const syncTime = document.getElementById('sync-time');
    
    const stateLoading = document.getElementById('state-loading');
    const stateError = document.getElementById('state-error');
    const stateEmpty = document.getElementById('state-empty');
    const feedContainer = document.getElementById('feed-container');
    const btnRetry = document.getElementById('btn-retry');
    
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    const categoryPills = document.getElementById('category-pills');
    const btnResetFilters = document.getElementById('btn-reset-filters');
    
    const floatingActionBar = document.getElementById('floating-action-bar');
    const selectionText = document.getElementById('selection-text');
    const btnClearSelection = document.getElementById('btn-clear-selection');
    const btnTweetSelected = document.getElementById('btn-tweet-selected');
    
    const tweetModal = document.getElementById('tweet-modal');
    const modalClose = document.getElementById('modal-close');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const chkIncludeLink = document.getElementById('chk-include-link');
    const btnAutoTrim = document.getElementById('btn-auto-trim');
    const charCounter = document.getElementById('char-counter');
    const charProgress = document.getElementById('char-progress');
    const btnCopyTweet = document.getElementById('btn-copy-tweet');
    const btnSendTweet = document.getElementById('btn-send-tweet');
    
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');

    // ----------------------------------------------------------------------
    // 3. API INTEGRATION (FETCHING DATA)
    // ----------------------------------------------------------------------
    async function fetchReleaseNotes(forceRefresh = false) {
        setLoadingState(true);
        try {
            const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Server returned status ${response.status}`);
            }
            
            const result = await response.json();
            if (result.success) {
                releaseNotes = result.data;
                syncTime.textContent = result.last_fetched || 'Just now';
                statusText.textContent = "Connected";
                document.querySelector('.status-dot').className = "status-dot green";
                
                // Render dashboard
                updateCounts();
                renderFeed();
                showState('content');
            } else {
                throw new Error(result.error || 'Unknown server error');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            document.getElementById('error-message').textContent = error.message || 'Could not connect to the release feed. Please verify your connection.';
            statusText.textContent = "Offline/Error";
            document.querySelector('.status-dot').className = "status-dot orange animate-pulse";
            showState('error');
        } finally {
            setLoadingState(false);
        }
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            btnRefresh.disabled = true;
            refreshIcon.classList.add('spinning');
            if (releaseNotes.length === 0) {
                showState('loading');
            }
        } else {
            btnRefresh.disabled = false;
            // Let spinner animation run a tiny bit longer for smooth aesthetics
            setTimeout(() => {
                refreshIcon.classList.remove('spinning');
            }, 600);
        }
    }

    function showState(state) {
        stateLoading.style.display = state === 'loading' ? 'flex' : 'none';
        stateError.style.display = state === 'error' ? 'flex' : 'none';
        stateEmpty.style.display = state === 'empty' ? 'flex' : 'none';
        feedContainer.style.display = state === 'content' ? 'block' : 'none';
    }

    // ----------------------------------------------------------------------
    // 4. COUNTS & STATS UPDATE
    // ----------------------------------------------------------------------
    function updateCounts() {
        const counts = {
            all: 0,
            Feature: 0,
            Deprecation: 0,
            Announcement: 0,
            Issue: 0,
            Fixed: 0,
            General: 0
        };
        
        releaseNotes.forEach(entry => {
            entry.updates.forEach(update => {
                // Apply search filter if present when counting categories
                const matchesSearch = !searchTerm || 
                    entry.date.toLowerCase().includes(searchTerm) ||
                    (update.type && update.type.toLowerCase().includes(searchTerm)) ||
                    (update.text && update.text.toLowerCase().includes(searchTerm));
                
                if (matchesSearch) {
                    counts.all++;
                    const type = update.type || "General";
                    if (counts.hasOwnProperty(type)) {
                        counts[type]++;
                    } else {
                        counts.General++;
                    }
                }
            });
        });
        
        document.getElementById('count-all').textContent = counts.all;
        document.getElementById('count-feature').textContent = counts.Feature;
        document.getElementById('count-deprecation').textContent = counts.Deprecation;
        document.getElementById('count-announcement').textContent = counts.Announcement;
        document.getElementById('count-issue').textContent = counts.Issue;
        document.getElementById('count-fixed').textContent = counts.Fixed;
        document.getElementById('count-general').textContent = counts.General;
    }

    // ----------------------------------------------------------------------
    // 5. FEED RENDERING
    // ----------------------------------------------------------------------
    function renderFeed() {
        feedContainer.innerHTML = "";
        
        // Filter release notes
        const filteredEntries = [];
        let totalFilteredUpdates = 0;
        
        releaseNotes.forEach(entry => {
            const matchedUpdates = entry.updates.filter(update => {
                // Category filter
                const matchesCategory = selectedCategory === 'all' || update.type === selectedCategory;
                
                // Search filter
                const matchesSearch = !searchTerm || 
                    entry.date.toLowerCase().includes(searchTerm) ||
                    (update.type && update.type.toLowerCase().includes(searchTerm)) ||
                    (update.text && update.text.toLowerCase().includes(searchTerm));
                    
                return matchesCategory && matchesSearch;
            });
            
            if (matchedUpdates.length > 0) {
                filteredEntries.push({
                    ...entry,
                    updates: matchedUpdates
                });
                totalFilteredUpdates += matchedUpdates.length;
            }
        });
        
        if (totalFilteredUpdates === 0) {
            showState('empty');
            return;
        }
        
        showState('content');
        
        // Render timeline
        filteredEntries.forEach((entry, entryIndex) => {
            const section = document.createElement('div');
            section.className = "timeline-section";
            
            // Icon code for timeline date node based on date
            section.innerHTML = `
                <div class="timeline-date-node">
                    <i class="fa-regular fa-calendar"></i>
                </div>
                <div class="timeline-date-header">
                    <h2>${entry.date}</h2>
                    <a class="date-source-link" href="${entry.link}" target="_blank" rel="noopener noreferrer" title="View official release notes for this day">
                        <i class="fa-solid fa-up-right-from-square"></i> Docs
                    </a>
                </div>
                <div class="timeline-cards"></div>
            `;
            
            const cardsContainer = section.querySelector('.timeline-cards');
            
            entry.updates.forEach((update, updateIndex) => {
                const uniqueId = `${entry.date.replace(/[^a-zA-Z0-9]/g, '_')}_${updateIndex}`;
                const isSelected = selectedUpdates.has(uniqueId);
                
                const typeClass = (update.type || "General").toLowerCase();
                const badgeClass = `badge-${typeClass}`;
                
                // Get type icon
                let iconClass = "fa-solid fa-circle-info";
                if (update.type === "Feature") iconClass = "fa-solid fa-gift";
                else if (update.type === "Deprecation") iconClass = "fa-solid fa-ban";
                else if (update.type === "Issue") iconClass = "fa-solid fa-bug";
                else if (update.type === "Fixed") iconClass = "fa-solid fa-circle-check";
                else if (update.type === "Announcement") iconClass = "fa-solid fa-bullhorn";
                
                const card = document.createElement('div');
                card.className = `update-card card-${typeClass} ${isSelected ? 'selected' : ''} update-card-anim`;
                card.style.animationDelay = `${(entryIndex * 2 + updateIndex) * 0.05}s`;
                card.dataset.id = uniqueId;
                
                card.innerHTML = `
                    <div class="card-select-area">
                        <div class="custom-checkbox" role="checkbox" aria-checked="${isSelected}" aria-label="Select update to Tweet">
                            <i class="fa-solid fa-check"></i>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="card-header-info">
                            <span class="badge ${badgeClass}">
                                <i class="${iconClass}"></i> ${update.type || "General"}
                            </span>
                        </div>
                        <div class="card-content">
                            ${update.html}
                        </div>
                    </div>
                    <div class="card-actions">
                        <button class="btn-card-tweet" title="Quick tweet this update">
                            <i class="fa-brands fa-x-twitter"></i>
                        </button>
                    </div>
                `;
                
                // Attach event listener for checkbox select
                const selectArea = card.querySelector('.card-select-area');
                selectArea.addEventListener('click', (e) => {
                    e.stopPropagation();
                    toggleSelectUpdate(uniqueId, {
                        date: entry.date,
                        link: entry.link,
                        type: update.type || "General",
                        text: update.text
                    }, card);
                });
                
                // Attach event listener for card body to also toggle selection (excellent UX!)
                const cardBody = card.querySelector('.card-body');
                cardBody.addEventListener('click', () => {
                    toggleSelectUpdate(uniqueId, {
                        date: entry.date,
                        link: entry.link,
                        type: update.type || "General",
                        text: update.text
                    }, card);
                });
                
                // Quick Tweet Button Action
                const btnQuickTweet = card.querySelector('.btn-card-tweet');
                btnQuickTweet.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openComposerWithSingleUpdate({
                        date: entry.date,
                        link: entry.link,
                        type: update.type || "General",
                        text: update.text
                    });
                });
                
                cardsContainer.appendChild(card);
            });
            
            feedContainer.appendChild(section);
        });
    }

    // ----------------------------------------------------------------------
    // 6. SELECTION MANAGEMENT
    // ----------------------------------------------------------------------
    function toggleSelectUpdate(id, data, cardElement) {
        if (selectedUpdates.has(id)) {
            selectedUpdates.delete(id);
            cardElement.classList.remove('selected');
            cardElement.querySelector('.custom-checkbox').setAttribute('aria-checked', 'false');
        } else {
            selectedUpdates.set(id, data);
            cardElement.classList.add('selected');
            cardElement.querySelector('.custom-checkbox').setAttribute('aria-checked', 'true');
        }
        
        updateFloatingBar();
    }

    function clearSelection() {
        selectedUpdates.clear();
        
        // Remove class from all elements
        document.querySelectorAll('.update-card.selected').forEach(card => {
            card.classList.remove('selected');
            card.querySelector('.custom-checkbox').setAttribute('aria-checked', 'false');
        });
        
        updateFloatingBar();
    }

    function updateFloatingBar() {
        const count = selectedUpdates.size;
        if (count > 0) {
            selectionText.textContent = `${count} update${count > 1 ? 's' : ''} selected`;
            floatingActionBar.classList.add('visible');
        } else {
            floatingActionBar.classList.remove('visible');
        }
    }

    // ----------------------------------------------------------------------
    // 7. TWEET COMPOSITION & LOGIC
    // ----------------------------------------------------------------------
    // Global draft details
    let draftBaseText = "";
    let draftLink = "https://docs.cloud.google.com/bigquery/docs/release-notes";

    function getSelectedUpdatesText() {
        // Return structured text for selections
        const sortedSelected = Array.from(selectedUpdates.values());
        
        if (sortedSelected.length === 1) {
            const item = sortedSelected[0];
            return `📢 BigQuery Update - ${item.type} (${item.date}):\n\n${item.text}`;
        }
        
        // Multiple updates selected
        let text = `📢 BigQuery Updates Summary:\n\n`;
        sortedSelected.forEach((item, idx) => {
            text += `• [${item.type}] ${item.text.substring(0, 100)}${item.text.length > 100 ? '...' : ''}\n`;
        });
        return text;
    }

    function openComposerWithSingleUpdate(item) {
        // Clear previous selections and only select this one
        clearSelection();
        
        draftBaseText = `📢 BigQuery Update - ${item.type} (${item.date}):\n\n${item.text}`;
        draftLink = item.link;
        
        openComposerModal();
    }

    function openComposerWithSelection() {
        const sortedSelected = Array.from(selectedUpdates.values());
        if (sortedSelected.length === 0) return;
        
        draftBaseText = getSelectedUpdatesText();
        // Use the link of the first item, or general release notes link if multiple
        draftLink = sortedSelected.length === 1 ? sortedSelected[0].link : "https://docs.cloud.google.com/bigquery/docs/release-notes";
        
        openComposerModal();
    }

    function openComposerModal() {
        tweetTextarea.value = draftBaseText;
        chkIncludeLink.checked = true;
        
        updateTweetText();
        
        tweetModal.classList.add('open');
        tweetTextarea.focus();
    }

    function closeComposerModal() {
        tweetModal.classList.remove('open');
    }

    // Process tweet text with options and update details
    function getFullTweetText() {
        let text = tweetTextarea.value.trim();
        if (chkIncludeLink.checked && draftLink) {
            text += `\n\nRead more: ${draftLink}`;
        }
        return text;
    }

    function calculateTweetLength(text) {
        // Twitter counts any URL as 23 characters
        const urlRegex = /https?:\/\/[^\s]+/g;
        const urls = text.match(urlRegex) || [];
        let len = text.length;
        urls.forEach(url => {
            len = len - url.length + 23;
        });
        return len;
    }

    function updateTweetText() {
        const text = getFullTweetText();
        const count = calculateTweetLength(text);
        
        charCounter.textContent = `${count} / 280`;
        
        // Reset warnings
        charCounter.classList.remove('warning', 'danger');
        btnSendTweet.disabled = false;
        
        if (count > 260 && count <= 280) {
            charCounter.classList.add('warning');
        } else if (count > 280) {
            charCounter.classList.add('danger');
            // Allow copy/post still, but let them know it will be truncated on Twitter
        }
        
        // Update SVG Progress Circle
        const percent = Math.min(count / 280, 1);
        const strokeOffset = RING_CIRCUMFERENCE - (percent * RING_CIRCUMFERENCE);
        charProgress.style.strokeDashoffset = strokeOffset;
        
        // Progress color
        if (count > 280) {
            charProgress.style.stroke = "hsl(var(--deprecation-color))";
        } else if (count > 260) {
            charProgress.style.stroke = "hsl(var(--issue-color))";
        } else {
            charProgress.style.stroke = "hsl(var(--primary))";
        }
    }

    // Auto-trim algorithm to shorten content nicely
    function smartAutoTrim() {
        const linkSnippet = chkIncludeLink.checked && draftLink ? `\n\nRead more: ${draftLink}` : '';
        const linkSnippetLength = calculateTweetLength(linkSnippet);
        const maxContentLength = 280 - linkSnippetLength; // Allowed space for raw text

        let currentText = tweetTextarea.value.trim();
        const currentLength = calculateTweetLength(currentText);
        
        if (currentLength + linkSnippetLength <= 280) {
            showToast("Tweet already fits within the 280 limit!");
            return;
        }

        // We need to trim the text area content
        // Let's find out how many characters we need to chop
        // A simple word-level truncation
        const targetLen = maxContentLength - 4; // leave room for ' ...'
        if (targetLen <= 0) return;
        
        let trimmed = currentText;
        if (trimmed.length > targetLen) {
            trimmed = trimmed.substring(0, targetLen);
            // Chop back to last space so we don't end on half a word
            const lastSpace = trimmed.lastIndexOf(' ');
            if (lastSpace > 50) { // arbitrary threshold to prevent wiping out everything
                trimmed = trimmed.substring(0, lastSpace);
            }
            trimmed = trimmed.trim() + ' ...';
        }
        
        tweetTextarea.value = trimmed;
        updateTweetText();
        showToast("Auto-trimmed text to fit character limit!");
    }

    // Copy draft tweet to clipboard
    function copyTweetToClipboard() {
        const text = getFullTweetText();
        navigator.clipboard.writeText(text).then(() => {
            showToast("Copied tweet draft to clipboard!");
            
            // Temporary success indicator in composer button
            const copyIcon = btnCopyTweet.querySelector('i');
            copyIcon.className = "fa-solid fa-checkSuccess fa-check";
            btnCopyTweet.style.color = "hsl(var(--feature-color))";
            
            setTimeout(() => {
                copyIcon.className = "fa-solid fa-copy";
                btnCopyTweet.style.color = "";
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            showToast("Failed to copy to clipboard", "error");
        });
    }

    // Open X/Twitter intent sharing
    function postToTwitter() {
        const text = getFullTweetText();
        const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    }

    // ----------------------------------------------------------------------
    // 8. TOAST NOTIFICATION UTILITY
    // ----------------------------------------------------------------------
    function showToast(message, type = "success") {
        toastMessage.textContent = message;
        
        const icon = toast.querySelector('.toast-icon');
        if (type === "success") {
            toast.style.borderColor = "hsl(var(--feature-color))";
            icon.className = "fa-solid fa-circle-check toast-icon";
            icon.style.color = "hsl(var(--feature-color))";
        } else {
            toast.style.borderColor = "hsl(var(--deprecation-color))";
            icon.className = "fa-solid fa-circle-xmark toast-icon";
            icon.style.color = "hsl(var(--deprecation-color))";
        }
        
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    // ----------------------------------------------------------------------
    // 9. EVENT LISTENERS SETUP
    // ----------------------------------------------------------------------
    
    // Core Actions
    btnRefresh.addEventListener('click', () => fetchReleaseNotes(true));
    btnRetry.addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search
    searchInput.addEventListener('input', (e) => {
        searchTerm = e.target.value.toLowerCase().trim();
        searchClear.style.display = searchTerm ? 'block' : 'none';
        updateCounts();
        renderFeed();
    });
    
    searchClear.addEventListener('click', () => {
        searchInput.value = "";
        searchTerm = "";
        searchClear.style.display = 'none';
        updateCounts();
        renderFeed();
        searchInput.focus();
    });
    
    // Category pills
    categoryPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.filter-pill');
        if (!pill) return;
        
        // Update active class
        document.querySelectorAll('.filter-pill').forEach(btn => {
            btn.classList.remove('active');
            btn.setAttribute('aria-selected', 'false');
        });
        pill.classList.add('active');
        pill.setAttribute('aria-selected', 'true');
        
        selectedCategory = pill.dataset.category;
        renderFeed();
    });
    
    // Reset filters
    btnResetFilters.addEventListener('click', resetSearchAndFilters);
    
    function resetSearchAndFilters() {
        searchInput.value = "";
        searchTerm = "";
        searchClear.style.display = 'none';
        
        document.querySelectorAll('.filter-pill').forEach(btn => {
            btn.classList.remove('active');
            btn.setAttribute('aria-selected', 'false');
        });
        const allPill = document.querySelector('.filter-pill[data-category="all"]');
        allPill.classList.add('active');
        allPill.setAttribute('aria-selected', 'true');
        
        selectedCategory = "all";
        updateCounts();
        renderFeed();
    }

    // Floating action bar actions
    btnClearSelection.addEventListener('click', clearSelection);
    btnTweetSelected.addEventListener('click', openComposerWithSelection);

    // Modal Events
    modalClose.addEventListener('click', closeComposerModal);
    
    // Close modal on click outside content card
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeComposerModal();
        }
    });
    
    // Update tweet length as user types
    tweetTextarea.addEventListener('input', updateTweetText);
    chkIncludeLink.addEventListener('change', updateTweetText);
    
    // Composer action events
    btnAutoTrim.addEventListener('click', smartAutoTrim);
    btnCopyTweet.addEventListener('click', copyTweetToClipboard);
    btnSendTweet.addEventListener('click', postToTwitter);

    // Keyboard support: Close modal on Escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.classList.contains('open')) {
            closeComposerModal();
        }
    });

    // ----------------------------------------------------------------------
    // 10. INITIALIZATION
    // ----------------------------------------------------------------------
    // Fetch release notes on load (reads cache first, which will trigger fetch automatically)
    fetchReleaseNotes(false);
});
