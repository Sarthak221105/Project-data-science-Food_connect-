document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");

    // LOGIN HANDLER
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const formData = new FormData(loginForm);
            const data = Object.fromEntries(formData.entries());

            try {
                const res = await fetch("http://localhost:3000/api/auth/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(data),
                });

                const result = await res.json();
                const msgBox = document.getElementById("loginMsg");

                if (res.ok) {
                    msgBox.innerText = "Login successful!";
                    
                    // Store token and user info
                    localStorage.setItem("token", result.token);
                    localStorage.setItem("role", result.user.userType);
                    localStorage.setItem("userId", result.user.id);
                    
                    console.log("=== LOGIN DEBUG INFO ===");
                    console.log("Full result:", result);
                    console.log("Token stored:", result.token ? "Present" : "Missing");
                    console.log("User object:", result.user);
                    console.log("User type from server:", result.user.userType);
                    console.log("User ID from server:", result.user.id);
                    console.log("========================");

                    const role = result.user.userType;
                    console.log('Login successful, user role:', role);
                    console.log('Redirecting to:', role === "restaurant" ? "/restaurant/dashboard.html" : "/ngo/dashboard.html");
                    
                    // Small delay to ensure localStorage is set
                    setTimeout(() => {
                        if (role === "restaurant") {
                            window.location.href = "http://localhost:3000/restaurant/dashboard.html";
                        } else if (role === "ngo") {
                            window.location.href = "http://localhost:3000/ngo/dashboard.html";
                        } else {
                            console.log('Unknown role:', role);
                            msgBox.innerText = "Unknown role: " + role;
                        }
                    }, 100);
                } else {
                    msgBox.innerText = result.error || "Login failed!";
                }
            } catch (err) {
                console.error("Login error:", err);
                document.getElementById("loginMsg").innerText = "Server error.";
            }
        });
    }

    // REGISTER HANDLER
    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const formData = new FormData(registerForm);
            const data = Object.fromEntries(formData.entries());

            try {
                const res = await fetch("http://localhost:3000/api/auth/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(data),
                });

                const result = await res.json();
                const msgBox = document.getElementById("registerMsg");

                if (res.ok) {
                    msgBox.innerText = "Registered successfully! You can now log in.";
                    registerForm.reset();
                } else {
                    msgBox.innerText = result.error || "Registration failed!";
                }
            } catch (err) {
                console.error("Registration error:", err);
                document.getElementById("registerMsg").innerText = "Server error.";
            }
        });
    }

    // ANALYTICS FUNCTIONALITY
    if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
        loadAnalytics();
    }
});

// Analytics Functions
function showAnalyticsTab(tabName) {
    // Hide all content tabs
    const contentTabs = document.querySelectorAll('.analytics-content');
    contentTabs.forEach(tab => tab.classList.remove('active'));
    
    // Remove active class from all tab buttons
    const tabButtons = document.querySelectorAll('.analytics-tab');
    tabButtons.forEach(button => button.classList.remove('active'));
    
    // Show selected content tab
    const selectedTab = document.getElementById(tabName + '-tab');
    if (selectedTab) {
        selectedTab.classList.add('active');
    }
    
    // Add active class to clicked button
    const activeButton = document.querySelector(`[onclick="showAnalyticsTab('${tabName}')"]`);
    if (activeButton) {
        activeButton.classList.add('active');
    }
}

async function loadAnalytics() {
    try {
        // Show loading state
        showLoadingState();
        
        // Fetch analytics data from the server
        const response = await fetch('http://localhost:3000/api/analytics', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            updateAnalyticsDisplay(data);
        } else {
            // If server endpoint doesn't exist, use mock data
            console.log('Analytics endpoint not available, using mock data');
            const mockData = generateMockAnalytics();
            updateAnalyticsDisplay(mockData);
        }
    } catch (error) {
        console.error('Error loading analytics:', error);
        // Use mock data as fallback
        const mockData = generateMockAnalytics();
        updateAnalyticsDisplay(mockData);
    }
}

function showLoadingState() {
    const loadingElements = [
        'total-restaurants', 'total-ngos', 'total-posts', 'success-rate',
        'top-restaurant', 'top-restaurant-stats', 'daily-average',
        'top-location', 'top-location-stats', 'expiring-soon',
        'avg-response-time', 'completion-rate', 'active-users'
    ];
    
    loadingElements.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = 'Loading...';
        }
    });
}

function updateAnalyticsDisplay(data) {
    console.log('Updating analytics display with data:', data); // Debug log
    
    // Update overview metrics
    document.getElementById('total-restaurants').textContent = data.totalRestaurants || '0';
    document.getElementById('total-ngos').textContent = data.totalNGOs || '0';
    document.getElementById('total-posts').textContent = data.totalPosts || '0';
    document.getElementById('success-rate').textContent = (data.successRate || '0') + '%';
    
    // Update detailed metrics
    document.getElementById('top-restaurant').textContent = data.topRestaurant?.name || 'N/A';
    document.getElementById('top-restaurant-stats').textContent = 
        `${data.topRestaurant?.totalPosts || 0} posts, ${data.topRestaurant?.successRate || 0}% success`;
    
    document.getElementById('daily-average').textContent = data.dailyAverage || '0';
    document.getElementById('top-location').textContent = data.topLocation?.name || 'N/A';
    document.getElementById('top-location-stats').textContent = 
        `${data.topLocation?.count || 0} posts`;
    
    document.getElementById('expiring-soon').textContent = data.expiringSoon || '0';
    document.getElementById('avg-response-time').textContent = data.avgResponseTime || '0';
    document.getElementById('completion-rate').textContent = (data.completionRate || '0') + '%';
    document.getElementById('active-users').textContent = data.activeUsers || '0';
    
    // Update restaurant list
    updateRestaurantList(data.topRestaurants || []);
    
    // Update location list
    updateLocationList(data.topLocations || []);
    
    // Update trend charts
    updateTrendCharts(data.trends || {});
}

function updateRestaurantList(restaurants) {
    const container = document.getElementById('top-restaurants-list');
    if (!container) return;
    
    console.log('Updating restaurant list with:', restaurants); // Debug log
    
    if (restaurants.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 2rem;"><p style="color: var(--text-light);">No restaurant data available</p></div>';
        return;
    }
    
    const html = restaurants.map((restaurant, index) => `
        <div class="restaurant-item">
            <div class="restaurant-rank">${index + 1}</div>
            <div class="restaurant-info">
                <div class="restaurant-name">${restaurant.name || 'Unknown Restaurant'}</div>
                <div class="restaurant-stats">
                    ${restaurant.totalPosts || 0} posts • ${restaurant.successRate || 0}% success rate • ${restaurant.location || 'Unknown Location'}
                </div>
            </div>
        </div>
    `).join('');
    
    container.innerHTML = html;
}

function updateLocationList(locations) {
    const container = document.getElementById('locations-list');
    if (!container) return;
    
    if (locations.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 2rem;"><p style="color: var(--text-light);">No location data available</p></div>';
        return;
    }
    
    const html = locations.map(location => `
        <div class="location-item">
            <div class="location-name">${location.name}</div>
            <div class="location-count">${location.count} posts</div>
        </div>
    `).join('');
    
    container.innerHTML = html;
}

function updateTrendCharts(trends) {
    // Update weekly trend chart
    const weeklyContainer = document.getElementById('weekly-trend');
    if (weeklyContainer && trends.weekly) {
        weeklyContainer.innerHTML = createTrendChart(trends.weekly, 'Weekly Posts');
    }
    
    // Update success trend chart
    const successContainer = document.getElementById('success-trend');
    if (successContainer && trends.success) {
        successContainer.innerHTML = createTrendChart(trends.success, 'Success Rate %');
    }
}

function createTrendChart(data, title) {
    if (!data || data.length === 0) {
        return '<p style="color: var(--text-light);">No trend data available</p>';
    }
    
    const maxValue = Math.max(...data.map(d => d.value));
    const chartHeight = 120;
    
    const bars = data.map(item => {
        const height = (item.value / maxValue) * chartHeight;
        return `
            <div style="display: flex; flex-direction: column; align-items: center; flex: 1;">
                <div style="width: 20px; height: ${height}px; background: linear-gradient(to top, var(--success-color), var(--primary-color)); border-radius: 4px 4px 0 0;"></div>
                <small style="margin-top: 0.5rem; font-size: 0.7rem; color: var(--text-light);">${item.label}</small>
            </div>
        `;
    }).join('');
    
    return `
        <div style="height: 100%; display: flex; align-items: end; justify-content: space-around; padding: 1rem;">
            ${bars}
        </div>
    `;
}

function generateMockAnalytics() {
    return {
        totalRestaurants: 15,
        totalNGOs: 12,
        totalPosts: 350,
        successRate: 20,
        topRestaurant: {
            name: 'Pizza Palace',
            totalPosts: 45,
            successRate: 26.7,
            location: 'New York'
        },
        dailyAverage: 11.7,
        topLocation: {
            name: 'Downtown',
            count: 78
        },
        expiringSoon: 12,
        avgResponseTime: 4.2,
        completionRate: 85,
        activeUsers: 23,
        topRestaurants: [
            { name: 'Pizza Palace', totalPosts: 45, successRate: 26.7, location: 'New York' },
            { name: 'Burger House', totalPosts: 38, successRate: 21.1, location: 'Los Angeles' },
            { name: 'Sushi Express', totalPosts: 32, successRate: 31.3, location: 'Chicago' },
            { name: 'Taco Bell', totalPosts: 28, successRate: 25.0, location: 'Houston' },
            { name: 'Subway', totalPosts: 25, successRate: 28.0, location: 'Phoenix' }
        ],
        topLocations: [
            { name: 'Downtown', count: 78 },
            { name: 'Shopping Mall', count: 65 },
            { name: 'Restaurant Back Door', count: 52 },
            { name: 'Loading Dock', count: 45 },
            { name: 'Side Entrance', count: 38 }
        ],
        trends: {
            weekly: [
                { label: 'Mon', value: 12 },
                { label: 'Tue', value: 15 },
                { label: 'Wed', value: 18 },
                { label: 'Thu', value: 14 },
                { label: 'Fri', value: 22 },
                { label: 'Sat', value: 19 },
                { label: 'Sun', value: 11 }
            ],
            success: [
                { label: 'Week 1', value: 18 },
                { label: 'Week 2', value: 22 },
                { label: 'Week 3', value: 19 },
                { label: 'Week 4', value: 25 }
            ]
        }
    };
}
