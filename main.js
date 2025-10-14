class SpotifyAnalyzer {
    constructor() {
        this.data = [];
        this.filteredData = [];
        this.currentPeriod = 'all';
        this.currentTab = 'artists';
        this.selectedDate = null; // For specific day filter
        this.initializeEventListeners();
        
        // Store globally for auto-loading
        window.spotifyAnalyzer = this;
    }

    initializeEventListeners() {
        // File upload
        const fileInput = document.getElementById('fileInput');
        fileInput.addEventListener('change', (e) => this.handleFileUpload(e));

        // Time filters
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handlePeriodFilter(e));
        });

        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handleTabSwitch(e));
        });
        
        // Sorting buttons
        document.querySelectorAll('.sort-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handleSortChange(e));
        });
        
        // Specific day picker
        const datePicker = document.getElementById('datePicker');
        if (datePicker) {
            datePicker.addEventListener('change', (e) => this.handleDateSelection(e));
        }
    }
    
    handleSortChange(event) {
        const sortButtons = document.querySelectorAll(`.sort-btn[data-tab="${this.currentTab}"]`);
        sortButtons.forEach(btn => btn.classList.remove('active'));
        event.target.classList.add('active');
        
        const sortType = event.target.dataset.sort;
        this.updateDisplay(sortType);
    }

    async autoLoadLocalFiles() {
        const filePaths = [
            'StreamingHistory_music_0.json',
            'StreamingHistory_music_1.json', 
            'StreamingHistory_music_2.json',
            'StreamingHistory_music_3.json'
        ];
        
        const fileStatus = document.getElementById('fileStatus');
        fileStatus.textContent = 'Loading local files...';
        
        try {
            const allData = [];
            let loadedFiles = 0;
            
            for (const path of filePaths) {
                try {
                    const response = await fetch(path);
                    if (response.ok) {
                        const jsonData = await response.json();
                        allData.push(...jsonData);
                        loadedFiles++;
                        console.log(`Loaded ${path}`);
                    }
                } catch (error) {
                    console.log(`Could not load ${path}:`, error.message);
                }
            }
            
            if (loadedFiles === 0) {
                fileStatus.textContent = 'No local files found. Please use file upload.';
                return;
            }
            
            // Filter out non-music data
            this.data = allData.filter(item => 
                item.artistName && item.trackName && item.msPlayed > 30000
            );
            
            fileStatus.textContent = `Auto-loaded ${this.data.length} music streams from ${loadedFiles} local files`;
            
            this.filterDataByPeriod();
            this.updateDisplay();
            
        } catch (error) {
            console.error('Error auto-loading files:', error);
            fileStatus.textContent = 'Error loading local files. Please use file upload.';
        }
    }

    async handleFileUpload(event) {
        const files = Array.from(event.target.files);
        const fileStatus = document.getElementById('fileStatus');
        
        if (files.length === 0) return;

        fileStatus.textContent = `Loading ${files.length} files...`;
        
        try {
            const allData = [];
            
            for (const file of files) {
                const text = await this.readFile(file);
                const jsonData = JSON.parse(text);
                allData.push(...jsonData);
            }

            // Filter out non-music data (audiobooks, podcasts, etc.)
            this.data = allData.filter(item => 
                item.artistName && item.trackName && item.msPlayed > 30000 // At least 30 seconds
            );

            fileStatus.textContent = `Loaded ${this.data.length} music streams from ${files.length} files`;
            
            this.filterDataByPeriod();
            this.updateDisplay();
            
        } catch (error) {
            console.error('Error loading files:', error);
            fileStatus.textContent = 'Error loading files. Please check file format.';
        }
    }

    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => resolve(e.target.result);
            reader.onerror = reject;
            reader.readAsText(file);
        });
    }

    handleDateSelection(event) {
        // Clear active state from filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        
        const dateString = event.target.value;
        if (dateString) {
            this.selectedDate = new Date(dateString);
            this.currentPeriod = 'specificDay';
            this.filterDataByPeriod();
            this.updateDisplay();
        } else {
            // If date is cleared, revert to "all" filter
            this.selectedDate = null;
            document.querySelector('.filter-btn[data-period="all"]').classList.add('active');
            this.currentPeriod = 'all';
            this.filterDataByPeriod();
            this.updateDisplay();
        }
    }

    handlePeriodFilter(event) {
        // Update active button
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        event.target.classList.add('active');
        
        // Clear date picker when using period buttons
        const datePicker = document.getElementById('datePicker');
        if (datePicker) {
            datePicker.value = '';
        }
        
        this.selectedDate = null;
        this.currentPeriod = event.target.dataset.period;
        this.filterDataByPeriod();
        this.updateDisplay();
        
        // Update date range info display
        this.updateDateRangeInfo();
    }
    
    updateDateRangeInfo() {
        const dateRangeInfo = document.getElementById('dateRangeInfo');
        const dateRangeText = document.getElementById('dateRangeText');
        
        if (this.filteredData.length === 0) {
            dateRangeInfo.style.display = 'none';
            return;
        }
        
        // Get earliest and latest dates in filtered data
        const dates = this.filteredData.map(item => new Date(item.endTime));
        const minDate = new Date(Math.min(...dates));
        const maxDate = new Date(Math.max(...dates));
        
        const formatDate = (date) => {
            return date.toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            });
        };
        
        dateRangeText.textContent = `${formatDate(minDate)} to ${formatDate(maxDate)}`;
        dateRangeInfo.style.display = 'block';
    }

    handleTabSwitch(event) {
        // Update active tab button
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        event.target.classList.add('active');
        
        // Update active tab content
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        this.currentTab = event.target.dataset.tab;
        document.getElementById(this.currentTab).classList.add('active');
        
        // Find active sort for this tab
        let activeSort = document.querySelector(`.sort-btn.active[data-tab="${this.currentTab}"]`);
        
        // If no active sort found for this tab, select the first sort button
        if (!activeSort && this.currentTab === 'timeline') {
            const firstSortBtn = document.querySelector(`.sort-btn[data-tab="${this.currentTab}"]`);
            if (firstSortBtn) {
                firstSortBtn.classList.add('active');
                activeSort = firstSortBtn;
            }
        }
        
        const sortType = activeSort ? activeSort.dataset.sort : null;
        
        console.log(`Switching to tab ${this.currentTab} with sortType ${sortType}`);
        this.updateDisplay(sortType);
    }

    filterDataByPeriod() {
        if (this.currentPeriod === 'all') {
            this.filteredData = [...this.data];
            return;
        }

        // Get current date and set to the beginning of the day
        const now = new Date();
        now.setHours(23, 59, 59, 999); // End of the current day

        let cutoffDate = new Date();
        cutoffDate.setHours(0, 0, 0, 0); // Start of the current day

        switch (this.currentPeriod) {
            case 'specificDay':
                if (this.selectedDate) {
                    // Set cutoff to the selected date
                    cutoffDate = new Date(this.selectedDate);
                    cutoffDate.setHours(0, 0, 0, 0);
                    
                    // Set end time to the end of the selected date
                    now.setTime(cutoffDate.getTime());
                    now.setHours(23, 59, 59, 999);
                }
                break;
            
            case 'today':
                // Just use the start of today as cutoff
                break;
                
            case 'week':
                // Last 7 days (including today)
                cutoffDate.setDate(cutoffDate.getDate() - 6);
                break;
                
            case 'month':
                // Last 30 days (including today)
                cutoffDate.setDate(cutoffDate.getDate() - 29);
                break;
                
            case '3months':
                // Last 90 days (including today)
                cutoffDate.setDate(cutoffDate.getDate() - 89);
                break;
                
            case '6months':
                // Last 180 days (including today)
                cutoffDate.setDate(cutoffDate.getDate() - 179);
                break;
                
            case 'year':
                // Last 365 days (including today)
                cutoffDate.setDate(cutoffDate.getDate() - 364);
                break;
                
            case 'thisMonth':
                // First day of current month
                cutoffDate.setDate(1);
                break;
                
            case 'thisYear':
                // First day of current year
                cutoffDate.setMonth(0, 1);
                break;
        }

        // Filter data based on the calculated cutoff date
        this.filteredData = this.data.filter(item => {
            const itemDate = new Date(item.endTime);
            return itemDate >= cutoffDate && itemDate <= now;
        });
        
        // Update display of date range
        this.updateDateRangeInfo();
    }

    updateDisplay(sortType = null) {
        try {
            this.updateStatsOverview();
            
            // If no sort type provided, use default for the current tab
            if (!sortType) {
                switch (this.currentTab) {
                    case 'artists':
                        sortType = 'repeat';
                        break;
                    case 'tracks':
                        sortType = 'repeat';
                        break;
                    case 'timeline':
                        sortType = 'tracks';
                        break;
                    case 'insights':
                        // No sort type needed
                        break;
                }
            }
            
            console.log(`Updating display for tab ${this.currentTab} with sortType ${sortType}`);
            
            // Update the active sort button if not already set
            const activeSortBtn = document.querySelector(`.sort-btn.active[data-tab="${this.currentTab}"]`);
            if (!activeSortBtn && sortType) {
                const matchingSortBtn = document.querySelector(`.sort-btn[data-tab="${this.currentTab}"][data-sort="${sortType}"]`);
                if (matchingSortBtn) {
                    // Remove active from other sort buttons for this tab
                    document.querySelectorAll(`.sort-btn[data-tab="${this.currentTab}"]`).forEach(btn => {
                        btn.classList.remove('active');
                    });
                    matchingSortBtn.classList.add('active');
                }
            }
            
            switch (this.currentTab) {
                case 'artists':
                    this.updateArtistsList(sortType);
                    break;
                case 'tracks':
                    this.updateTracksList(sortType);
                    break;
                case 'timeline':
                    this.updateTimeline(sortType);
                    break;
                case 'insights':
                    this.updateInsights();
                    break;
            }
        } catch (err) {
            console.error('Error in updateDisplay:', err);
            // Try to recover by showing an error message in the active tab
            const activeTab = document.querySelector('.tab-content.active');
            if (activeTab) {
                activeTab.innerHTML = `
                    <h2>Error Updating Display</h2>
                    <div style="text-align: center; padding: 40px;">
                        <p>There was an error updating the display. Please try reloading the page.</p>
                        <p style="font-size: 0.8rem; opacity: 0.7; margin-top: 10px;">${err.message}</p>
                    </div>
                `;
            }
        }
    }

    updateStatsOverview() {
        if (this.filteredData.length === 0) {
            document.getElementById('totalPlays').textContent = '0';
            document.getElementById('totalTime').textContent = '0m';
            document.getElementById('uniqueArtists').textContent = '0';
            document.getElementById('uniqueTracks').textContent = '0';
            document.getElementById('averageDaily').textContent = '0';
            document.getElementById('topGenre').textContent = '-';
            return;
        }
    
        const totalPlays = this.filteredData.length;
        const totalTime = this.filteredData.reduce((sum, item) => sum + item.msPlayed, 0);
        const uniqueArtists = new Set(this.filteredData.map(item => item.artistName)).size;
        const uniqueTracks = new Set(this.filteredData.map(item => `${item.artistName} - ${item.trackName}`)).size;
        
        // Calculate date range for average calculation
        const dates = this.filteredData.map(item => new Date(item.endTime).toDateString());
        const uniqueDates = new Set(dates);
        const daysListened = uniqueDates.size;
        
        // Calculate average daily listening
        const avgDailyMs = daysListened > 0 ? totalTime / daysListened : 0;
        
        document.getElementById('totalPlays').textContent = totalPlays.toLocaleString();
        document.getElementById('totalTime').textContent = this.formatDuration(totalTime);
        document.getElementById('uniqueArtists').textContent = uniqueArtists.toLocaleString();
        document.getElementById('uniqueTracks').textContent = uniqueTracks.toLocaleString();
        document.getElementById('averageDaily').textContent = this.formatDuration(avgDailyMs);
        document.getElementById('topGenre').textContent = 'N/A'; // Spotify data doesn't include genre info
    }

    updateArtistsList(sortType = 'repeat') {
        const artistStats = {};
        
        this.filteredData.forEach(item => {
            if (!artistStats[item.artistName]) {
                artistStats[item.artistName] = {
                    plays: 0,
                    totalTime: 0,
                    tracks: new Set(),
                    lastPlayed: new Date(0),
                    // For repeat calculation
                    tracksWithCounts: {},
                    repeatFactor: 0
                };
            }
            
            artistStats[item.artistName].plays++;
            artistStats[item.artistName].totalTime += item.msPlayed;
            artistStats[item.artistName].tracks.add(item.trackName);
            
            // Track for repeat calculation
            if (!artistStats[item.artistName].tracksWithCounts[item.trackName]) {
                artistStats[item.artistName].tracksWithCounts[item.trackName] = 0;
            }
            artistStats[item.artistName].tracksWithCounts[item.trackName]++;
            
            // Track last played date
            const playedDate = new Date(item.endTime);
            if (playedDate > artistStats[item.artistName].lastPlayed) {
                artistStats[item.artistName].lastPlayed = playedDate;
            }
        });
        
        // Calculate repeat factor (average plays per unique track)
        Object.values(artistStats).forEach(artist => {
            const uniqueTrackCount = artist.tracks.size;
            if (uniqueTrackCount > 0) {
                artist.repeatFactor = artist.plays / uniqueTrackCount;
            }
            
            // Find most repeated track
            let maxPlays = 0;
            let mostRepeatedTrack = '';
            Object.entries(artist.tracksWithCounts).forEach(([track, count]) => {
                if (count > maxPlays) {
                    maxPlays = count;
                    mostRepeatedTrack = track;
                }
            });
            artist.mostRepeatedTrack = mostRepeatedTrack;
            artist.mostRepeatedCount = maxPlays;
        });

        let sortedArtists;
        
        // Sort based on the selected method
        switch (sortType) {
            case 'plays':
                sortedArtists = Object.entries(artistStats)
                    .sort((a, b) => b[1].plays - a[1].plays);
                break;
            case 'tracks':
                sortedArtists = Object.entries(artistStats)
                    .sort((a, b) => b[1].tracks.size - a[1].tracks.size);
                break;
            case 'recent':
                sortedArtists = Object.entries(artistStats)
                    .sort((a, b) => b[1].lastPlayed - a[1].lastPlayed);
                break;
            case 'repeat':
                sortedArtists = Object.entries(artistStats)
                    .sort((a, b) => b[1].repeatFactor - a[1].repeatFactor);
                break;
            case 'time':
            default:
                sortedArtists = Object.entries(artistStats)
                    .sort((a, b) => b[1].totalTime - a[1].totalTime);
                break;
        }
        
        // Limit to top 50
        sortedArtists = sortedArtists.slice(0, 50);

        this.renderList('artistList', sortedArtists, (name, stats) => {
            let primaryStat, secondaryStat, tertiaryInfo = '';
            
            switch (sortType) {
                case 'plays':
                    primaryStat = `${stats.plays} plays`;
                    secondaryStat = this.formatDuration(stats.totalTime);
                    break;
                case 'tracks':
                    primaryStat = `${stats.tracks.size} tracks`;
                    secondaryStat = `${stats.plays} plays`;
                    break;
                case 'recent':
                    primaryStat = this.formatDate(stats.lastPlayed);
                    secondaryStat = `${stats.plays} plays`;
                    break;
                case 'repeat':
                    primaryStat = `${stats.plays} plays`;
                    secondaryStat = `${stats.repeatFactor.toFixed(1)}× repeat rate`;
                    if (stats.mostRepeatedTrack && stats.mostRepeatedCount > 1) {
                        tertiaryInfo = `Most repeated: "${stats.mostRepeatedTrack}" (${stats.mostRepeatedCount}×)`;
                    }
                    break;
                case 'time':
                default:
                    primaryStat = `${stats.plays} plays`;
                    secondaryStat = this.formatDuration(stats.totalTime);
                    break;
            }
            
            return {
                name: name,
                details: stats.tracks.size > 0 
                    ? `${stats.tracks.size} unique tracks${tertiaryInfo ? ' • ' + tertiaryInfo : ''}`
                    : '',
                stats: `<span class="primary">${primaryStat}</span><span class="secondary">${secondaryStat}</span>`
            };
        });
    }

    updateTracksList(sortType = 'repeat') {
        const trackStats = {};
        
        this.filteredData.forEach(item => {
            const key = `${item.artistName} - ${item.trackName}`;
            if (!trackStats[key]) {
                trackStats[key] = {
                    artist: item.artistName,
                    track: item.trackName,
                    plays: 0,
                    totalTime: 0,
                    lastPlayed: new Date(0),
                    consecutivePlays: 0,
                    playDates: []
                };
            }
            
            trackStats[key].plays++;
            trackStats[key].totalTime += item.msPlayed;
            
            // Track play dates for streak calculation
            trackStats[key].playDates.push(new Date(item.endTime));
            
            // Track last played date
            const playedDate = new Date(item.endTime);
            if (playedDate > trackStats[key].lastPlayed) {
                trackStats[key].lastPlayed = playedDate;
            }
        });
        
        // Sort play dates and calculate consecutive plays (streaks)
        Object.values(trackStats).forEach(track => {
            track.playDates.sort((a, b) => a - b);
            
            // Calculate the average time between plays (in days)
            if (track.playDates.length > 1) {
                let totalDays = 0;
                for (let i = 1; i < track.playDates.length; i++) {
                    const diffTime = Math.abs(track.playDates[i] - track.playDates[i-1]);
                    const diffDays = diffTime / (1000 * 60 * 60 * 24);
                    totalDays += diffDays;
                }
                track.avgDaysBetweenPlays = totalDays / (track.playDates.length - 1);
            } else {
                track.avgDaysBetweenPlays = Infinity;
            }
            
            // Calculate maximum streak (plays on the same day)
            const playsByDay = {};
            track.playDates.forEach(date => {
                const day = date.toDateString();
                if (!playsByDay[day]) {
                    playsByDay[day] = 0;
                }
                playsByDay[day]++;
            });
            track.maxDailyPlays = Math.max(...Object.values(playsByDay));
        });

        let sortedTracks;
        
        // Sort based on the selected method
        switch (sortType) {
            case 'plays':
                sortedTracks = Object.values(trackStats)
                    .sort((a, b) => b.plays - a.plays);
                break;
            case 'recent':
                sortedTracks = Object.values(trackStats)
                    .sort((a, b) => b.lastPlayed - a.lastPlayed);
                break;
            case 'alphabetical':
                sortedTracks = Object.values(trackStats)
                    .sort((a, b) => a.track.localeCompare(b.track));
                break;
            case 'repeat':
                // Sort by a combination of play count and frequency
                sortedTracks = Object.values(trackStats)
                    .sort((a, b) => {
                        // First by max daily plays (most in a single day)
                        if (b.maxDailyPlays !== a.maxDailyPlays) {
                            return b.maxDailyPlays - a.maxDailyPlays;
                        }
                        // Then by total plays
                        return b.plays - a.plays;
                    });
                break;
            case 'time':
            default:
                sortedTracks = Object.values(trackStats)
                    .sort((a, b) => b.totalTime - a.totalTime);
                break;
        }
        
        // Limit to top 50
        sortedTracks = sortedTracks.slice(0, 50);

        this.renderList('trackList', sortedTracks, (track) => {
            let primaryStat, secondaryStat, tertiaryInfo = '';
            
            switch (sortType) {
                case 'plays':
                    primaryStat = `${track.plays} plays`;
                    secondaryStat = this.formatDuration(track.totalTime);
                    break;
                case 'recent':
                    primaryStat = this.formatDate(track.lastPlayed);
                    secondaryStat = `${track.plays} plays`;
                    break;
                case 'alphabetical':
                    primaryStat = `${track.plays} plays`;
                    secondaryStat = this.formatDuration(track.totalTime);
                    break;
                case 'repeat':
                    if (track.maxDailyPlays > 1) {
                        primaryStat = `${track.plays} plays`;
                        secondaryStat = `Max ${track.maxDailyPlays} plays in a day`;
                    } else {
                        primaryStat = `${track.plays} plays`;
                        secondaryStat = this.formatDate(track.lastPlayed);
                    }
                    break;
                case 'time':
                default:
                    primaryStat = `${track.plays} plays`;
                    secondaryStat = this.formatDuration(track.totalTime);
                    break;
            }
            
            return {
                name: track.track,
                details: `by ${track.artist}`,
                stats: `<span class="primary">${primaryStat}</span><span class="secondary">${secondaryStat}</span>`
            };
        });
    }

    updateTimeline(sortType = 'tracks') {
        try {
            const timelineChart = document.getElementById('timelineChart');
            
            if (!timelineChart) {
                console.error('Timeline chart element not found');
                return;
            }
            
            if (this.filteredData.length === 0) {
                timelineChart.innerHTML = '<p style="text-align: center; opacity: 0.6; padding: 40px;">No data available for selected period</p>';
                return;
            }
            
            console.log(`Rendering timeline with sort type: ${sortType}`);
            
            // For song timeline view
            if (sortType === 'tracks') {
                this.renderSongTimeline(timelineChart);
                return;
            }
            
            // Group data by the selected time interval
            const stats = {};
            
            this.filteredData.forEach(item => {
                const date = new Date(item.endTime);
                let key;
                
                switch (sortType) {
                    case 'hourly':
                        key = date.getHours();
                        break;
                    case 'weekly':
                        // Get ISO week number
                        const d = new Date(date);
                        d.setHours(0, 0, 0, 0);
                        d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
                        const week = Math.floor((d - new Date(d.getFullYear(), 0, 4)) / 604800000);
                        key = `Week ${week + 1}`;
                        break;
                    case 'monthly':
                        key = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
                        break;
                    case 'daily':
                    default:
                        key = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                        break;
                }
                
                if (!stats[key]) {
                    stats[key] = {
                        plays: 0,
                        totalTime: 0
                    };
                }
                stats[key].plays++;
                stats[key].totalTime += item.msPlayed;
            });

            // Sort the keys based on the view type
            let sortedKeys;
            
            if (sortType === 'hourly') {
                // For hourly, sort by hour number (0-23)
                sortedKeys = Object.keys(stats).map(Number).sort((a, b) => a - b);
            } else {
                // For other views, sort chronologically
                sortedKeys = Object.keys(stats).sort();
            }
            
            // Format hourly keys to show AM/PM
            if (sortType === 'hourly') {
                sortedKeys = sortedKeys.map(hour => {
                    const hourStr = hour % 12 || 12;
                    const ampm = hour < 12 ? 'AM' : 'PM';
                    return `${hourStr} ${ampm}`;
                });
            }
            
            // If we have too many data points, limit what we display
            const maxBars = 30;
            if (sortedKeys.length > maxBars && sortType === 'daily') {
                sortedKeys = sortedKeys.slice(-maxBars);
            }
            
            let chartHTML = '<div style="padding: 20px;">';
            
            // Chart title
            let chartTitle;
            switch (sortType) {
                case 'hourly':
                    chartTitle = 'Listening by Hour of Day';
                    break;
                case 'weekly':
                    chartTitle = 'Weekly Listening Activity';
                    break;
                case 'monthly':
                    chartTitle = 'Monthly Listening Activity';
                    break;
                case 'daily':
                default:
                    chartTitle = 'Daily Listening Activity';
                    break;
            }
            
            chartHTML += `<h3 style="margin-bottom: 20px; color: #1ed760;">${chartTitle}</h3>`;
            
            if (sortedKeys.length === 0) {
                chartHTML += '<p style="text-align: center; opacity: 0.6;">No data available for selected period</p>';
            } else {
                // Get the max plays value for scaling
                const values = Object.values(stats);
                const maxPlays = Math.max(...values.map(day => day.plays));
                
                chartHTML += '<div style="display: grid; gap: 8px; max-height: 400px; overflow-y: auto;">';
                
                sortedKeys.forEach(key => {
                    const stat = stats[key];
                    const percentage = (stat.plays / maxPlays) * 100;
                    
                    chartHTML += `
                        <div style="display: flex; align-items: center; gap: 10px; padding: 5px 0;">
                            <div style="width: 100px; font-size: 0.8rem; opacity: 0.8;">${key}</div>
                            <div style="flex: 1; background: rgba(255,255,255,0.1); border-radius: 4px; height: 20px; overflow: hidden;">
                                <div style="background: linear-gradient(45deg, #1db954, #1ed760); height: 100%; width: ${percentage}%; border-radius: 4px; transition: width 0.3s ease;"></div>
                            </div>
                            <div style="width: 120px; text-align: right; font-size: 0.8rem;">
                                <div style="color: #1ed760; font-weight: 600;">${stat.plays} plays</div>
                                <div style="opacity: 0.8; font-size: 0.7rem;">${this.formatDuration(stat.totalTime)}</div>
                            </div>
                        </div>
                    `;
                });
                
                chartHTML += '</div>';
            }
            
            chartHTML += '</div>';
            timelineChart.innerHTML = chartHTML;
        } catch (err) {
            console.error('Error in updateTimeline:', err);
            const timelineChart = document.getElementById('timelineChart');
            if (timelineChart) {
                timelineChart.innerHTML = `<div style="padding: 40px; text-align: center;">
                    <p>There was an error rendering the timeline. Please try a different view.</p>
                    <p style="font-size: 0.8rem; opacity: 0.7; margin-top: 10px;">${err.message}</p>
                </div>`;
            }
        }
    }
    
    renderSongTimeline(container) {
        try {
            // Sort data chronologically
            const sortedData = [...this.filteredData].sort((a, b) => 
                new Date(a.endTime) - new Date(b.endTime)
            );
            
            let chartHTML = '<div style="padding: 20px;">';
            chartHTML += '<h3 style="margin-bottom: 20px; color: #1ed760;">Song Timeline</h3>';
            
            if (sortedData.length === 0) {
                chartHTML += '<p style="text-align: center; opacity: 0.6;">No data available for selected period</p>';
                container.innerHTML = chartHTML + '</div>';
                return;
            }
            
            // Limit the number of songs to display to prevent browser freezing
            const maxSongs = 200;
            const displayData = sortedData.length > maxSongs ? 
                sortedData.slice(-maxSongs) : sortedData;
                
            if (sortedData.length > maxSongs) {
                chartHTML += `<div style="background: rgba(29, 185, 84, 0.1); padding: 10px; border-radius: 8px; margin-bottom: 15px; text-align: center;">
                    Showing the ${maxSongs} most recent songs out of ${sortedData.length} total tracks in this period
                </div>`;
            }
            
            chartHTML += `<div style="display: grid; gap: 15px; max-height: 600px; overflow-y: auto;">`;
            
            let currentDate = '';
            displayData.forEach((item, index) => {
                try {
                    const date = new Date(item.endTime);
                    const formattedDate = date.toLocaleDateString('en-US', { 
                        weekday: 'short',
                        month: 'short', 
                        day: 'numeric'
                    });
                    
                    const formattedTime = date.toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                    
                    // Add date header when the date changes
                    if (formattedDate !== currentDate) {
                        currentDate = formattedDate;
                        chartHTML += `
                            <div style="margin-top: 15px; padding: 8px; background: rgba(255,255,255,0.1); 
                                        border-radius: 8px; font-weight: bold; color: #1ed760;">
                                ${formattedDate}
                            </div>
                        `;
                    }
                    
                    // Add track entry
                    chartHTML += `
                        <div style="display: flex; align-items: center; background: rgba(255,255,255,0.05); 
                                    border-radius: 12px; padding: 12px; transition: all 0.3s ease;"
                             class="song-timeline-item">
                            
                            <div style="width: 60px; font-size: 0.85rem; opacity: 0.7; flex-shrink: 0;">
                                ${formattedTime}
                            </div>
                            
                            <div style="flex-grow: 1; margin-left: 15px;">
                                <div style="font-weight: 600; font-size: 1rem; margin-bottom: 3px;">
                                    ${this.escapeHtml(item.trackName)}
                                </div>
                                <div style="font-size: 0.85rem; opacity: 0.8;">
                                    ${this.escapeHtml(item.artistName)}
                                </div>
                            </div>
                            
                            <div style="width: 80px; text-align: right; flex-shrink: 0;">
                                <div style="color: #1ed760; font-size: 0.9rem; font-weight: 600;">
                                    ${this.formatDuration(item.msPlayed)}
                                </div>
                            </div>
                        </div>
                    `;
                } catch (err) {
                    console.error(`Error rendering track ${index}:`, err);
                    // Skip this track and continue
                }
            });
            
            chartHTML += '</div></div>';
            container.innerHTML = chartHTML;
        } catch (err) {
            console.error('Error in renderSongTimeline:', err);
            container.innerHTML = `<div style="padding: 20px; text-align: center;">
                <h3 style="color: #1ed760; margin-bottom: 15px;">Song Timeline</h3>
                <p>There was an error rendering the timeline. Please try again or select a different view.</p>
                <p style="font-size: 0.8rem; opacity: 0.7; margin-top: 10px;">${err.message}</p>
            </div>`;
        }
    }

    updateInsights() {
        const insightsContent = document.getElementById('insightsContent');
        
        if (this.filteredData.length === 0) {
            insightsContent.innerHTML = '<p class="empty-state">Load your streaming history to see insights</p>';
            return;
        }
        
        // Calculate insights
        const totalTracks = this.filteredData.length;
        const totalTime = this.filteredData.reduce((sum, item) => sum + item.msPlayed, 0);
        
        // Get unique days listened
        const daysListened = new Set(
            this.filteredData.map(item => 
                new Date(item.endTime).toLocaleDateString()
            )
        ).size;
        
        // Get most active day
        const dayStats = {};
        this.filteredData.forEach(item => {
            const day = new Date(item.endTime).toLocaleDateString();
            if (!dayStats[day]) {
                dayStats[day] = { plays: 0, totalTime: 0 };
            }
            dayStats[day].plays++;
            dayStats[day].totalTime += item.msPlayed;
        });
        
        const mostActiveDay = Object.entries(dayStats)
            .sort((a, b) => b[1].plays - a[1].plays)[0];
            
        // Calculate listening streak
        const sortedDays = Object.keys(dayStats).sort((a, b) => 
            new Date(a) - new Date(b)
        );
        
        // Get listening by hour of day
        const hourStats = {};
        this.filteredData.forEach(item => {
            const hour = new Date(item.endTime).getHours();
            if (!hourStats[hour]) hourStats[hour] = 0;
            hourStats[hour]++;
        });
        
        const peakHour = Object.entries(hourStats)
            .sort((a, b) => b[1] - a[1])[0][0];
            
        const formatHour = (hour) => {
            const h = hour % 12 || 12;
            const ampm = hour < 12 ? 'AM' : 'PM';
            return `${h}${ampm}`;
        };
        
        // Format most active day
        const activeDayDate = new Date(mostActiveDay[0]);
        const formattedActiveDay = activeDayDate.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric'
        });
        
        // Build insights HTML
        let html = `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px;">
                <div class="insight-card">
                    <h3>Days Listened</h3>
                    <div class="insight-value">${daysListened}</div>
                    <div class="insight-desc">Days with at least one track played</div>
                </div>
                
                <div class="insight-card">
                    <h3>Average Per Day</h3>
                    <div class="insight-value">${Math.round(totalTracks / daysListened)}</div>
                    <div class="insight-desc">Average tracks per active day</div>
                </div>
                
                <div class="insight-card">
                    <h3>Most Active Day</h3>
                    <div class="insight-value">${formattedActiveDay}</div>
                    <div class="insight-desc">${mostActiveDay[1].plays} tracks · ${this.formatDuration(mostActiveDay[1].totalTime)}</div>
                </div>
                
                <div class="insight-card">
                    <h3>Peak Listening Time</h3>
                    <div class="insight-value">${formatHour(peakHour)}</div>
                    <div class="insight-desc">Most active hour of the day</div>
                </div>
            </div>
        `;
        
        insightsContent.innerHTML = html;
    }

    renderList(containerId, data, formatter) {
        const container = document.getElementById(containerId);
        
        if (data.length === 0) {
            container.innerHTML = '<p class="empty-state">No data available for selected period</p>';
            return;
        }

        let html = '';
        data.forEach((item, index) => {
            const formatted = Array.isArray(item) ? formatter(item[0], item[1]) : formatter(item);
            
            html += `
                <div class="list-item">
                    <div class="item-rank">${index + 1}</div>
                    <div class="item-info">
                        <div class="item-name">${this.escapeHtml(formatted.name)}</div>
                        <div class="item-details">${this.escapeHtml(formatted.details)}</div>
                    </div>
                    <div class="item-stats">${formatted.stats}</div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }
    
    formatDate(date) {
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        });
    }

    formatDuration(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) {
            return `${days}d ${hours % 24}h ${minutes % 60}m`;
        } else if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else {
            return `${minutes}m ${seconds % 60}s`;
        }
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the analyzer when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new SpotifyAnalyzer();
});

// Auto-load files when the page loads
window.addEventListener('load', async () => {
    const analyzer = window.spotifyAnalyzer;
    if (analyzer) {
        // Try to auto-load local files first
        await analyzer.autoLoadLocalFiles();
    }
});