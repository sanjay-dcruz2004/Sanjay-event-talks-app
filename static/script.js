// BigQuery Release Notes Viewer - Frontend JS

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    let releaseNotes = [];
    let filteredNotes = [];
    let currentFilterType = 'all';
    let currentSearchQuery = '';
    let currentSortOrder = 'newest'; // 'newest' or 'oldest'

    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const statusBadge = document.getElementById('status-badge');
    const lastUpdatedTime = document.getElementById('last-updated-time');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    const typeFilters = document.getElementById('type-filters');
    const viewTitle = document.getElementById('view-title');
    const itemCountSummary = document.getElementById('item-count-summary');
    const sortSelect = document.getElementById('sort-select');
    
    // States views
    const loadingState = document.getElementById('loading-state');
    const emptyState = document.getElementById('empty-state');
    const errorState = document.getElementById('error-state');
    const notesContainer = document.getElementById('notes-container');
    const retryBtn = document.getElementById('retry-btn');
    const resetFiltersBtn = document.getElementById('reset-filters-btn');
    
    // Modal elements
    const shareModal = document.getElementById('share-modal');
    const closeModelBtn = document.getElementById('close-modal-btn');
    const cancelShareBtn = document.getElementById('cancel-share-btn');
    const submitShareBtn = document.getElementById('submit-share-btn');
    const tweetComposer = document.getElementById('tweet-composer');
    const tweetLivePreview = document.getElementById('tweet-live-preview');
    const charCounter = document.getElementById('char-counter');
    const progressCircle = document.getElementById('progress-circle');
    const warningMsg = document.getElementById('warning-msg');
    
    // SVG Circle properties
    const circleRadius = 9;
    const circleCircumference = 2 * Math.PI * circleRadius;
    progressCircle.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
    progressCircle.style.strokeDashoffset = circleCircumference;

    // Toast Notification System
    function showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconClass = 'fa-info-circle toast-icon-info';
        if (type === 'success') iconClass = 'fa-circle-check toast-icon-success';
        if (type === 'error') iconClass = 'fa-triangle-exclamation toast-icon-error';
        
        toast.innerHTML = `
            <i class="fa-solid ${iconClass}"></i>
            <span>${message}</span>
        `;
        
        container.appendChild(toast);
        
        // Remove toast after animation completes
        setTimeout(() => {
            toast.style.animation = 'toastIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) reverse forwards';
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 4000);
    }

    // Fetch Release Notes from API
    async function fetchReleaseNotes() {
        // UI Updates for loading
        refreshBtn.disabled = true;
        refreshIcon.classList.add('fa-spin');
        statusBadge.textContent = 'Syncing...';
        statusBadge.className = 'badge-status status-loading';
        
        loadingState.style.display = 'flex';
        notesContainer.style.display = 'none';
        emptyState.style.display = 'none';
        errorState.style.display = 'none';
        
        try {
            const response = await fetch('/api/release-notes');
            const data = await response.json();
            
            if (response.ok && data.status === 'success') {
                releaseNotes = data.notes;
                
                // Update state
                updateLastRefreshedTime();
                updateTypeCounts();
                filterAndRenderNotes();
                
                statusBadge.textContent = 'Synced';
                statusBadge.className = 'badge-status status-synced';
                showToast(`Successfully synced ${releaseNotes.length} updates!`, 'success');
            } else {
                throw new Error(data.message || 'Failed to fetch release notes from server.');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            statusBadge.textContent = 'Error';
            statusBadge.className = 'badge-status status-error';
            document.getElementById('error-message').textContent = error.message;
            errorState.style.display = 'flex';
            loadingState.style.display = 'none';
            showToast('Failed to retrieve release notes.', 'error');
        } finally {
            refreshBtn.disabled = false;
            refreshIcon.classList.remove('fa-spin');
        }
    }

    // Update timestamps
    function updateLastRefreshedTime() {
        const now = new Date();
        const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        lastUpdatedTime.textContent = timeString;
    }

    // Calculate item counts for each category
    function updateTypeCounts() {
        const counts = {
            all: releaseNotes.length,
            Feature: 0,
            Announcement: 0,
            Issue: 0,
            Deprecation: 0,
            General: 0
        };
        
        releaseNotes.forEach(note => {
            const type = note.type;
            if (counts.hasOwnProperty(type)) {
                counts[type]++;
            } else {
                counts['General']++;
            }
        });
        
        // Update DOM pills
        document.getElementById('count-all').textContent = counts.all;
        document.getElementById('count-feature').textContent = counts.Feature;
        document.getElementById('count-announcement').textContent = counts.Announcement;
        document.getElementById('count-issue').textContent = counts.Issue;
        document.getElementById('count-deprecation').textContent = counts.Deprecation;
        document.getElementById('count-general').textContent = counts.General;
    }

    // Filter and Sort notes based on user inputs, then render
    function filterAndRenderNotes() {
        filteredNotes = releaseNotes.filter(note => {
            // Category filter
            const matchesType = currentFilterType === 'all' || note.type === currentFilterType;
            
            // Search query filter
            const searchLower = currentSearchQuery.toLowerCase();
            const matchesSearch = !currentSearchQuery || 
                note.date.toLowerCase().includes(searchLower) ||
                note.type.toLowerCase().includes(searchLower) ||
                note.text.toLowerCase().includes(searchLower);
                
            return matchesType && matchesSearch;
        });

        // Apply Sorting
        filteredNotes.sort((a, b) => {
            // Since date format in feed is generally 'Month Day, Year' (e.g. June 17, 2026),
            // and we also have note.updated timestamp which is ISO, let's parse note.updated
            const timeA = new Date(a.updated || a.date).getTime();
            const timeB = new Date(b.updated || b.date).getTime();
            
            if (currentSortOrder === 'newest') {
                return timeB - timeA;
            } else {
                return timeA - timeB;
            }
        });

        // Render UI states
        loadingState.style.display = 'none';
        
        if (filteredNotes.length === 0) {
            notesContainer.style.display = 'none';
            emptyState.style.display = 'flex';
            
            if (currentSearchQuery) {
                document.getElementById('empty-message').textContent = `No results found for "${currentSearchQuery}".`;
            } else if (currentFilterType !== 'all') {
                document.getElementById('empty-message').textContent = `No updates of type "${currentFilterType}" found.`;
            } else {
                document.getElementById('empty-message').textContent = "We couldn't find any release notes.";
            }
        } else {
            emptyState.style.display = 'none';
            notesContainer.style.display = 'flex';
            renderNotesList();
        }
        
        // Update header count details
        updateHeaderSummary();
    }

    function updateHeaderSummary() {
        let titleText = 'All Release Notes';
        if (currentFilterType !== 'all') {
            titleText = `${currentFilterType}s`;
        }
        if (currentSearchQuery) {
            titleText += ` matching "${currentSearchQuery}"`;
        }
        viewTitle.textContent = titleText;
        
        const count = filteredNotes.length;
        itemCountSummary.textContent = `Showing ${count} update${count === 1 ? '' : 's'}`;
    }

    // Render Cards in Container
    function renderNotesList() {
        notesContainer.innerHTML = '';
        
        filteredNotes.forEach((note, index) => {
            const card = document.createElement('article');
            card.className = `note-card card-${note.type.toLowerCase()}`;
            // Stagger animation speed for cards
            card.style.animationDelay = `${index * 0.05}s`;
            
            // Map types to beautiful icons
            let iconClass = 'fa-cube';
            if (note.type === 'Feature') iconClass = 'fa-circle-plus';
            if (note.type === 'Announcement') iconClass = 'fa-bullhorn';
            if (note.type === 'Issue') iconClass = 'fa-triangle-exclamation';
            if (note.type === 'Deprecation') iconClass = 'fa-ban';
            
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-meta-left">
                        <span class="badge-type badge-${note.type.toLowerCase()}">
                            <i class="fa-solid ${iconClass}"></i> ${note.type}
                        </span>
                        <span class="card-date">
                            <i class="fa-regular fa-calendar"></i> ${note.date}
                        </span>
                    </div>
                    <div class="card-actions-right">
                        <a href="${note.link}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="View original release notes">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i>
                        </a>
                    </div>
                </div>
                <div class="card-body">
                    ${note.content}
                </div>
                <div class="card-footer">
                    <button class="tweet-action-btn" data-id="${note.id}">
                        <i class="fa-brands fa-x-twitter"></i> Tweet update
                    </button>
                </div>
            `;
            
            notesContainer.appendChild(card);
        });

        // Attach listeners to share buttons dynamically
        document.querySelectorAll('.tweet-action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const noteId = e.currentTarget.getAttribute('data-id');
                const selectedNote = releaseNotes.find(n => n.id === noteId);
                if (selectedNote) {
                    openShareModal(selectedNote);
                }
            });
        });
    }

    // Tweet Sharing & Modal Functions
    function openShareModal(note) {
        // Draft format: 📢 [BigQuery Update: Type] - Date \n\n Text \n\n Read more: URL
        const titlePart = `📢 [BigQuery ${note.type}] - ${note.date}\n\n`;
        const linkPart = `\n\nRead more: ${note.link}`;
        
        // Calculate max text length we can insert to avoid going over 280
        // Standard Twitter web intent character limit is 280
        const availableLength = 280 - titlePart.length - linkPart.length;
        
        let noteText = note.text;
        if (noteText.length > availableLength) {
            // Trim to fit inside limits
            noteText = noteText.substring(0, availableLength - 3) + '...';
        }
        
        const defaultTweet = `${titlePart}${noteText}${linkPart}`;
        
        tweetComposer.value = defaultTweet;
        updateTweetPreview(defaultTweet);
        
        shareModal.classList.add('active');
        tweetComposer.focus();
        // Place cursor at the end
        tweetComposer.setSelectionRange(tweetComposer.value.length, tweetComposer.value.length);
    }

    function closeShareModal() {
        shareModal.classList.remove('active');
    }

    function updateTweetPreview(text) {
        // Render links highlighted inside live preview card
        let htmlPreview = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\n/g, '<br>');
            
        // Regexp to match http/https urls and highlight them like Twitter does
        const urlPattern = /(https?:\/\/[^\s]+)/g;
        htmlPreview = htmlPreview.replace(urlPattern, '<a href="$1" target="_blank">$1</a>');
        
        tweetLivePreview.innerHTML = htmlPreview;
        
        // Character Counting & Styling
        const count = text.length;
        const limit = 280;
        const remaining = limit - count;
        
        charCounter.textContent = remaining;
        
        // Circle progress ring
        const progress = Math.min(count / limit, 1);
        const strokeOffset = circleCircumference - (progress * circleCircumference);
        progressCircle.style.strokeOffset = strokeOffset;
        progressCircle.style.strokeDashoffset = strokeOffset;
        
        // Styling based on character limits
        if (remaining < 0) {
            charCounter.style.color = 'var(--type-issue)';
            progressCircle.style.stroke = 'var(--type-issue)';
            warningMsg.style.display = 'block';
            submitShareBtn.disabled = true;
        } else if (remaining <= 20) {
            charCounter.style.color = 'var(--type-deprecation)';
            progressCircle.style.stroke = 'var(--type-deprecation)';
            warningMsg.style.display = 'none';
            submitShareBtn.disabled = false;
        } else {
            charCounter.style.color = 'var(--text-secondary)';
            progressCircle.style.stroke = 'var(--accent-blue)';
            warningMsg.style.display = 'none';
            submitShareBtn.disabled = false;
        }
    }

    // Send tweet intent trigger
    function sendTweet() {
        const text = tweetComposer.value.strip ? tweetComposer.value.strip() : tweetComposer.value.trim();
        if (text.length > 280) {
            showToast('Tweet content exceeds the 280-character limit.', 'error');
            return;
        }
        
        const encodedText = encodeURIComponent(text);
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodedText}`;
        
        showToast('Opening X/Twitter Composer...', 'success');
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer,width=550,height=420');
        closeShareModal();
    }

    // Event Listeners
    refreshBtn.addEventListener('click', fetchReleaseNotes);
    retryBtn.addEventListener('click', fetchReleaseNotes);
    
    // Sort logic
    sortSelect.addEventListener('change', (e) => {
        currentSortOrder = e.target.value;
        filterAndRenderNotes();
    });

    // Reset Filters helper
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        currentSearchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        // Reset type filters
        document.querySelectorAll('.filter-tag').forEach(tag => tag.classList.remove('active'));
        document.querySelector('.filter-tag[data-type="all"]').classList.add('active');
        currentFilterType = 'all';
        
        filterAndRenderNotes();
    });

    // Realtime search query input
    searchInput.addEventListener('input', (e) => {
        currentSearchQuery = e.target.value.trim();
        if (currentSearchQuery.length > 0) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        filterAndRenderNotes();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        currentSearchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        filterAndRenderNotes();
    });

    // Filter Buttons clicking logic
    typeFilters.addEventListener('click', (e) => {
        const button = e.target.closest('.filter-tag');
        if (!button) return;
        
        document.querySelectorAll('.filter-tag').forEach(tag => tag.classList.remove('active'));
        button.classList.add('active');
        
        currentFilterType = button.getAttribute('data-type');
        filterAndRenderNotes();
    });

    // Modal interactions
    closeModelBtn.addEventListener('click', closeShareModal);
    cancelShareBtn.addEventListener('click', closeShareModal);
    submitShareBtn.addEventListener('click', sendTweet);
    
    // Close modal clicking outside
    shareModal.addEventListener('click', (e) => {
        if (e.target === shareModal) {
            closeShareModal();
        }
    });

    // Live preview updating on typing
    tweetComposer.addEventListener('input', (e) => {
        updateTweetPreview(e.target.value);
    });

    // Esc Key closes modal
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && shareModal.classList.contains('active')) {
            closeShareModal();
        }
    });

    // Initialize application load
    fetchReleaseNotes();
});
