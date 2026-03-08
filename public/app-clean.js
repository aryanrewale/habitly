const API = `${window.location.origin}/api`;
let currentWater = 0;
let realtimeRefreshTimer = null;
let isRealtimeRefreshRunning = false;

if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
}

window.addEventListener('pageshow', () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
});

// Auth Check
async function checkAuth() {
    try {
        const res = await fetch(`${API}/auth/me`, { credentials: 'include' });
        if (!res.ok) throw new Error('unauthorized');
        const data = await res.json();
        localStorage.setItem('userEmail', data.user.email || '');
        localStorage.setItem('userName', `${data.user.firstName} ${data.user.lastName}`.trim());
        return data.user;
    } catch {
        window.location.href = 'index.html';
        return null;
    }
}

// Logout
async function logout() {
    try {
        await fetch(`${API}/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {}
    localStorage.clear();
    window.location.replace('index.html');
}

function applyThemeClean(theme) {
    if (theme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
    } else {
        document.body.removeAttribute('data-theme');
    }
    const btn = document.getElementById('themeToggleBtnClean');
    if (btn) {
        btn.classList.toggle('is-dark', theme === 'dark');
        btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
        btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
        btn.title = 'Toggle theme';
        const thumbIcon = btn.querySelector('.theme-water-thumb-icon i');
        if (thumbIcon) {
            thumbIcon.className = theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
        }
    }
}

function toggleThemeClean() {
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    localStorage.setItem('habitly_clean_theme', next);
    applyThemeClean(next);
}

function initializeCustomScrollbarClean() {
    const scrollbar = document.querySelector('.app-custom-scrollbar');
    const thumb = document.getElementById('appCustomScrollbarThumb');
    if (!scrollbar || !thumb) return;

    let thumbCurrentY = 0;
    let thumbTargetY = 0;
    let rafId = 0;
    let hideTimer = null;

    const animateThumb = () => {
        rafId = requestAnimationFrame(animateThumb);
        thumbCurrentY += (thumbTargetY - thumbCurrentY) * 0.18;
        thumb.style.transform = `translateY(${thumbCurrentY.toFixed(2)}px)`;
        if (Math.abs(thumbTargetY - thumbCurrentY) < 0.08) {
            thumbCurrentY = thumbTargetY;
            thumb.style.transform = `translateY(${thumbCurrentY.toFixed(2)}px)`;
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
    };

    const syncScrollbar = () => {
        const viewportHeight = window.innerHeight;
        const fullHeight = document.documentElement.scrollHeight;
        const maxPageScroll = Math.max(fullHeight - viewportHeight, 1);
        const scrollProgress = Math.min(window.scrollY / maxPageScroll, 1);
        const trackInnerHeight = scrollbar.clientHeight - 8;
        const thumbHeight = thumb.offsetHeight;
        const maxThumbTravel = Math.max(trackInnerHeight - thumbHeight, 0);
        thumbTargetY = Math.round(maxThumbTravel * scrollProgress);

        const shouldShow = fullHeight > viewportHeight + 20;
        scrollbar.classList.toggle('is-hidden', !shouldShow);
        if (!shouldShow) return;

        scrollbar.classList.add('is-active');
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            scrollbar.classList.remove('is-active');
        }, 520);

        if (!rafId) animateThumb();
    };

    window.addEventListener('scroll', syncScrollbar, { passive: true });
    window.addEventListener('resize', syncScrollbar);
    syncScrollbar();
}

class ParticleSystemClean {
    constructor() {
        this.canvas = document.getElementById('particleCanvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.resize();
        this.init();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    init() {
        this.particles = [];
        const count = Math.floor((this.canvas.width * this.canvas.height) / 20000);
        for (let i = 0; i < count; i += 1) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                vx: (Math.random() - 0.5) * 0.3,
                vy: (Math.random() - 0.5) * 0.3,
                radius: Math.random() * 2 + 1
            });
        }
        this.animate();
    }

    animate() {
        if (!this.ctx) return;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        const isDark = document.body.getAttribute('data-theme') === 'dark';
        const color = isDark ? 'rgba(129, 140, 248, 0.3)' : 'rgba(99, 102, 241, 0.2)';

        this.particles.forEach((p) => {
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < 0 || p.x > this.canvas.width) p.vx *= -1;
            if (p.y < 0 || p.y > this.canvas.height) p.vy *= -1;

            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = color;
            this.ctx.fill();
        });

        this.particles.forEach((p1, i) => {
            this.particles.slice(i + 1).forEach((p2) => {
                const dx = p1.x - p2.x;
                const dy = p1.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 100) {
                    this.ctx.beginPath();
                    this.ctx.strokeStyle = isDark
                        ? `rgba(129, 140, 248, ${0.1 * (1 - dist / 100)})`
                        : `rgba(99, 102, 241, ${0.08 * (1 - dist / 100)})`;
                    this.ctx.lineWidth = 0.5;
                    this.ctx.moveTo(p1.x, p1.y);
                    this.ctx.lineTo(p2.x, p2.y);
                    this.ctx.stroke();
                }
            });
        });

        requestAnimationFrame(() => this.animate());
    }
}

// Central refresh system for real-time updates
async function refreshAllSections() {
    if (isRealtimeRefreshRunning) return;
    isRealtimeRefreshRunning = true;
    const currentSection = document.querySelector('.section.active')?.id;
    
    // Always refresh dashboard as it's the central hub
    const refreshPromises = [loadDashboard()];
    
    // Refresh current active section
    switch(currentSection) {
        case 'meals':
            refreshPromises.push(loadMeals());
            break;
        case 'workouts':
            refreshPromises.push(loadWorkouts());
            break;
        case 'progress':
            refreshPromises.push(loadProgress());
            break;
        case 'reports':
            refreshPromises.push(loadReports());
            break;
        case 'history':
            refreshPromises.push(loadHistory());
            break;
        case 'profile':
            refreshPromises.push(loadProfile());
            break;
    }
    
    try {
        await Promise.all(refreshPromises);
    } finally {
        isRealtimeRefreshRunning = false;
    }
}

function evaluateUserPhase(dashboard, profile) {
    const calTarget = profile.calorieTarget || profile.targetCalories || dashboard.macros?.targetCalories || 2000;
    const proTarget = profile.proteinTarget || profile.targetProtein || dashboard.macros?.protein || 150;
    const workoutGoal = profile.workoutGoal || 5;
    const waterTarget = 8;

    const calScore = Math.min(((dashboard.todayCalories || 0) / calTarget) * 100, 100);
    const proScore = Math.min(((dashboard.todayProtein || 0) / proTarget) * 100, 100);
    const waterScore = Math.min(((dashboard.todayWater || 0) / waterTarget) * 100, 100);
    const workoutScore = (dashboard.todayWorkouts || 0) > 0 ? 100 : 30;

    const weeklyWorkoutScore = Math.min(((dashboard.weeklyWorkouts || 0) / workoutGoal) * 100, 100);
    const weeklyProteinScore = Math.min(((dashboard.weeklyAvgProtein || 0) / proTarget) * 100, 100);
    const weeklyCalorieDeviation = Math.abs((dashboard.weeklyAvgCalories || 0) - calTarget) / calTarget;
    const weeklyCalorieScore = Math.max(0, 100 - weeklyCalorieDeviation * 100);

    const overall = Math.round(
        calScore * 0.14 +
        proScore * 0.17 +
        waterScore * 0.12 +
        workoutScore * 0.1 +
        weeklyWorkoutScore * 0.2 +
        weeklyProteinScore * 0.15 +
        weeklyCalorieScore * 0.12
    );

    if (overall >= 80) {
        return {
            phase: 'Discipline',
            className: 'phase-discipline',
            note: `Locked in. ${overall}% adherence. Keep this routine stable this week.`
        };
    }
    if (overall >= 60) {
        return {
            phase: 'Consistent',
            className: 'phase-consistent',
            note: `Good momentum. ${overall}% adherence. Tighten one weak area to level up.`
        };
    }
    if (overall >= 40) {
        return {
            phase: 'Inconsistent',
            className: 'phase-inconsistent',
            note: `Mixed execution. ${overall}% adherence. Focus on daily protein + workout timing.`
        };
    }
    return {
        phase: 'Lazy',
        className: 'phase-lazy',
        note: `Low momentum right now (${overall}%). Start with 1 workout + target protein today.`
    };
}

function updateProfilePhaseUI(dashboard, profile) {
    const phaseEl = document.getElementById('profile-phase');
    const chipEl = document.getElementById('profile-phase-chip');
    const noteEl = document.getElementById('profile-phase-note');
    if (!phaseEl || !chipEl || !noteEl) return;

    const result = evaluateUserPhase(dashboard, profile);
    phaseEl.textContent = result.phase;
    noteEl.textContent = result.note;

    chipEl.classList.remove('phase-discipline', 'phase-consistent', 'phase-inconsistent', 'phase-lazy');
    chipEl.classList.add(result.className);
}

function startRealtimeRefresh() {
    if (realtimeRefreshTimer) clearInterval(realtimeRefreshTimer);
    realtimeRefreshTimer = setInterval(() => {
        if (document.hidden) return;
        refreshAllSections();
    }, 30000);

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) refreshAllSections();
    });
}

// Navigation
function showSection(id) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-tab').forEach(n => n.classList.remove('active'));
    
    const section = document.getElementById(id);
    const navItem = document.querySelector(`[data-section="${id}"]`);
    
    if (section) section.classList.add('active');
    if (navItem) {
        navItem.classList.add('active');
        updateNavSlider(navItem);
    }
    
    // Scroll to top when switching sections
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Load real-time data for each section
    if (id === 'dashboard') loadDashboard();
    if (id === 'meals') {
        Promise.all([loadMeals(), loadDashboard()]);
    }
    if (id === 'workouts') {
        Promise.all([loadWorkouts(), loadDashboard()]);
    }
    if (id === 'progress') {
        Promise.all([loadProgress(), loadDashboard()]);
    }
    if (id === 'reports') {
        Promise.all([loadReports(), loadDashboard()]);
    }
    if (id === 'history') {
        Promise.all([loadHistory(), loadDashboard()]);
    }
    if (id === 'profile') {
        Promise.all([loadProfile(), loadDashboard()]);
    }
}

function updateNavSlider(activeTab) {
    const slider = document.getElementById('navSlider');
    if (!slider || !activeTab) return;
    
    const tabRect = activeTab.getBoundingClientRect();
    const navPill = activeTab.parentElement;
    const navRect = navPill.getBoundingClientRect();
    
    const left = tabRect.left - navRect.left - 4;
    const width = tabRect.width;
    
    slider.style.left = `${left}px`;
    slider.style.width = `${width}px`;
}

function openAIQuickAssist() {
    showSection('reports');
    const insight = document.getElementById('report-insight');
    if (insight) {
        insight.classList.remove('ai-focus');
        void insight.offsetWidth;
        insight.classList.add('ai-focus');
        insight.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => insight.classList.remove('ai-focus'), 1300);
    }
}

// Dashboard
async function loadDashboard() {
    try {
        const [dashRes, profileRes] = await Promise.all([
            fetch(`${API}/dashboard`, { credentials: 'include' }),
            fetch(`${API}/profile`, { credentials: 'include' })
        ]);
        
        if (!dashRes.ok) throw new Error('Failed to fetch dashboard data');
        const data = await dashRes.json();
        const profile = profileRes.ok ? await profileRes.json() : {};
        
        // Hero
        const userName = localStorage.getItem('userName') || 'User';
        document.getElementById('hero-name').textContent = userName;
        
        // Performance Score (0-100) - Use profile targets or defaults
        const calTarget = profile.calorieTarget || profile.targetCalories || data.macros?.targetCalories || 2000;
        const proTarget = profile.proteinTarget || profile.targetProtein || data.macros?.protein || 150;
        const waterTarget = 8;
        
        const calScore = Math.min((data.todayCalories / calTarget) * 100, 100);
        const proScore = Math.min((data.todayProtein / proTarget) * 100, 100);
        const waterScore = Math.min((data.todayWater / waterTarget) * 100, 100);
        const workoutScore = data.todayWorkouts > 0 ? 100 : 0;
        
        const perfScore = Math.round((calScore + proScore + waterScore + workoutScore) / 4);
        const perfBox = document.getElementById('performance-box');
        perfBox.className = 'performance';
        if (perfScore < 30) perfBox.classList.add('perf-low');
        else if (perfScore < 70) perfBox.classList.add('perf-mid');
        else perfBox.classList.add('perf-high');
        document.getElementById('performance-score').textContent = `${perfScore}%`;
        
        // Calories Card
        const calConsumed = data.todayCalories || 0;
        const calRemaining = Math.max(calTarget - calConsumed, 0);
        document.getElementById('cal-target').textContent = calTarget;
        document.getElementById('cal-consumed').textContent = calConsumed;
        document.getElementById('cal-remaining').textContent = calRemaining;
        document.getElementById('cal-progress').style.width = `${Math.min((calConsumed/calTarget)*100, 100)}%`;
        
        // Protein Card
        const proCurrent = data.todayProtein || 0;
        const proRemaining = Math.max(proTarget - proCurrent, 0);
        document.getElementById('pro-target').textContent = `${proTarget}g`;
        document.getElementById('pro-current').textContent = `${proCurrent}g`;
        document.getElementById('pro-remaining').textContent = `${proRemaining}g`;
        document.getElementById('pro-progress').style.width = `${Math.min((proCurrent/proTarget)*100, 100)}%`;
        
        // Workout Card
        const workoutLogged = data.todayWorkouts > 0;
        const statusEl = document.getElementById('workout-status');
        statusEl.textContent = workoutLogged ? 'Logged ✓' : 'Not Logged';
        statusEl.className = workoutLogged ? 'status-text logged' : 'status-text';
        document.getElementById('workout-count').textContent = data.todayWorkouts || 0;
        
        // Water Card
        currentWater = data.todayWater || 0;
        document.getElementById('water-current').textContent = currentWater;
        document.getElementById('water-progress').style.width = `${Math.min((currentWater/waterTarget)*100, 100)}%`;
        
        // Human Feedback Line
        let feedbackText = '';
        if (calRemaining > 0) {
            feedbackText = `You are ${calRemaining} calories away from your goal today.`;
        } else if (calConsumed > calTarget) {
            feedbackText = `You've exceeded your calorie goal by ${calConsumed - calTarget} calories.`;
        } else {
            feedbackText = `Perfect! You've hit your calorie goal for today.`;
        }
        document.getElementById('feedback-line').textContent = feedbackText;
        
        // Insights
        const insights = [];
        if (proCurrent < proTarget * 0.5) insights.push('⚠️ Protein intake is low today.');
        else if (proCurrent >= proTarget) insights.push('💪 Protein goal achieved!');
        
        if (calConsumed >= calTarget * 0.9 && calConsumed <= calTarget * 1.1) insights.push('✅ Calories are on track.');
        else if (calConsumed > calTarget * 1.2) insights.push('⚠️ Calories exceeded target.');
        
        if (!workoutLogged) insights.push('🏋️ No workout logged today.');
        else insights.push('🔥 Great job on your workout!');
        
        if (currentWater < 4) insights.push('💧 Drink more water.');
        
        document.getElementById('insights').innerHTML = insights.map(i => `<li>${i}</li>`).join('');
        
        // Dashboard Recommendation
        generateDashboardRecommendation(data, profile, perfScore, calConsumed, proCurrent, currentWater, workoutLogged);
        
        // Goal Progress
        const currentWeight = data.currentWeight || 0;
        const targetWeight = 68;
        const startWeight = 72.5;
        
        let progress = 0;
        if (currentWeight > 0) {
            progress = ((startWeight - currentWeight) / (startWeight - targetWeight)) * 100;
            // Clamp progress between 0-100%
            progress = Math.max(0, Math.min(100, progress));
        }
        
        document.getElementById('goal-current').textContent = currentWeight > 0 ? `${currentWeight}kg` : 'Weight not set';
        document.getElementById('goal-percent').textContent = `${Math.round(progress)}%`;
        document.getElementById('goal-progress-text').textContent = `${Math.round(progress)}%`;
        
        const circumference = 2 * Math.PI * 40;
        const offset = circumference - (progress / 100) * circumference;
        document.getElementById('goal-ring').style.strokeDashoffset = offset;
        
        // Weekly Snapshot
        const weekCal = Math.round(data.weeklyAvgCalories || 0);
        const weekPro = Math.round(data.weeklyAvgProtein || 0);
        const weekWorkout = data.weeklyWorkouts || 0;
        const weekWeight = data.weeklyWeightChange || 0;

        const weekCalEl = document.getElementById('week-cal');
        const weekProEl = document.getElementById('week-pro');
        const weekWorkoutEl = document.getElementById('week-workout');
        const weekWeightEl = document.getElementById('week-weight');
        if (weekCalEl) weekCalEl.textContent = weekCal > 0 ? weekCal : 'No data';
        if (weekProEl) weekProEl.textContent = weekPro > 0 ? `${weekPro}g` : 'No data';
        if (weekWorkoutEl) weekWorkoutEl.textContent = weekWorkout;
        if (weekWeightEl) weekWeightEl.textContent = weekWeight !== 0 ? `${weekWeight}kg` : '0kg';
        updateProfilePhaseUI(data, profile);
        
    } catch (err) {
        console.error('Dashboard load error:', err);
        document.getElementById('performance-score').textContent = '--';
        document.getElementById('feedback-line').textContent = 'Unable to load dashboard data. Please try again.';
    }
}

// Meals
async function loadMeals() {
    try {
        const today = new Date().toISOString().split('T')[0];
        const [mealsRes, profileRes] = await Promise.all([
            fetch(`${API}/meals?date=${today}`, { credentials: 'include' }),
            fetch(`${API}/profile`, { credentials: 'include' })
        ]);
        
        if (!mealsRes.ok) throw new Error('Failed to fetch meals');
        const meals = await mealsRes.json();
        const profile = profileRes.ok ? await profileRes.json() : {};
        
        let totalCal = 0, totalPro = 0;
        const mealTotals = { breakfast: {cal: 0, pro: 0}, lunch: {cal: 0, pro: 0}, dinner: {cal: 0, pro: 0}, snacks: {cal: 0, pro: 0} };
        
        ['breakfast', 'lunch', 'dinner', 'snacks'].forEach(type => {
            const container = document.getElementById(`${type}-list`);
            const typeMeals = meals.filter(m => m.type === type);
            
            typeMeals.forEach(m => {
                mealTotals[type].cal += m.calories || 0;
                mealTotals[type].pro += m.protein || 0;
                totalCal += m.calories || 0;
                totalPro += m.protein || 0;
            });
            
            container.innerHTML = typeMeals.length 
                ? typeMeals.map(m => `
                    <div class="meal-item">
                        <div class="meal-info">
                            <div class="meal-name">${m.name}</div>
                            <div class="meal-macros">
                                Protein: ${m.protein || 0}g • 
                                Carbs: ${m.carbs || 0}g • 
                                Fat: ${m.fats || 0}g
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 0.75rem;">
                            <span class="meal-cal">${m.calories}cal</span>
                            <div class="meal-actions">
                                <button class="delete-btn" onclick="deleteMeal('${m._id || m.id}')" title="Delete">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                `).join('')
                : `<div class="empty">
                    <i class="fas fa-utensils"></i>
                    <div>No meals added</div>
                    <button class="empty-btn" onclick="openModal('mealModal')">Add Meal</button>
                   </div>`;
            
            document.getElementById(`${type}-cal`).textContent = `${mealTotals[type].cal} cal`;
            document.getElementById(`${type}-pro`).textContent = `${mealTotals[type].pro}g protein`;
        });
        
        // Daily Summary - Use profile targets or defaults
        const calTarget = profile.calorieTarget || profile.targetCalories || 2000;
        const proTarget = profile.proteinTarget || profile.targetProtein || 150;
        const remaining = Math.max(calTarget - totalCal, 0);
        
        document.getElementById('summary-cal').textContent = totalCal;
        document.getElementById('summary-pro').textContent = `${totalPro}g`;
        document.getElementById('summary-remaining').textContent = remaining;
        
        // Update dynamic targets
        document.getElementById('summary-cal-target').textContent = calTarget;
        document.getElementById('summary-pro-target').textContent = `${proTarget}g`;
        
        // Progress Bars
        const calPercent = Math.min((totalCal / calTarget) * 100, 100);
        const proPercent = Math.min((totalPro / proTarget) * 100, 100);
        document.getElementById('summary-cal-bar').style.width = `${calPercent}%`;
        document.getElementById('summary-pro-bar').style.width = `${proPercent}%`;
        
        // Smart Suggestion with Dynamic Colors
        const suggestionEl = document.getElementById('meal-suggestion');
        const proNeeded = Math.max(proTarget - totalPro, 0);
        
        suggestionEl.className = 'meal-suggestion';
        
        if (proNeeded > 50) {
            suggestionEl.textContent = `⚠️ You need ${proNeeded}g more protein today.`;
            suggestionEl.classList.add('show', 'danger');
        } else if (proNeeded > 20) {
            suggestionEl.textContent = `⚠️ You need ${proNeeded}g more protein today.`;
            suggestionEl.classList.add('show', 'warning');
        } else if (totalPro >= proTarget) {
            suggestionEl.textContent = `✅ Protein goal achieved! Great job!`;
            suggestionEl.classList.add('show', 'success');
        } else if (totalCal > calTarget * 1.2) {
            suggestionEl.textContent = `⚠️ You've exceeded your calorie goal. Consider lighter meals.`;
            suggestionEl.classList.add('show', 'warning');
        } else {
            suggestionEl.classList.remove('show');
        }
        
        // Generate meals recommendation
        generateMealsRecommendation(totalCal, totalPro, calTarget, proTarget);
        
    } catch (err) {
        console.error('Meals load error:', err);
        document.getElementById('meal-suggestion').textContent = '⚠️ Unable to load meals data. Please refresh the page.';
        document.getElementById('meal-suggestion').classList.add('show', 'danger');
    }
}

async function addMeal(e) {
    e.preventDefault();
    const form = e.target;
    const meal = {
        type: form.mealType.value,
        name: form.foodName.value,
        calories: parseInt(form.calories.value),
        protein: parseFloat(form.protein.value) || 0,
        carbs: parseFloat(form.carbs.value) || 0,
        fats: parseFloat(form.fats.value) || 0
    };
    
    try {
        await fetch(`${API}/meals`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(meal)
        });
        
        closeModal('mealModal');
        form.reset();
        form.mealType.value = 'breakfast';
        syncMealTypeTabs('breakfast');
        await refreshAllSections();
    } catch (err) {
        alert('Failed to add meal');
    }
}

async function deleteMeal(id) {
    if (!confirm('Delete this meal?')) return;
    
    try {
        await fetch(`${API}/meals/${id}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        await refreshAllSections();
    } catch (err) {
        alert('Failed to delete meal');
    }
}

function editMeal(id) {
    alert('Edit feature coming soon!');
}

// Workouts
async function loadWorkouts() {
    try {
        const res = await fetch(`${API}/workouts`, { credentials: 'include' });
        if (!res.ok) throw new Error('Failed to fetch workouts');
        const workouts = await res.json();
        
        // Calculate weekly stats
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const weekWorkouts = workouts.filter(w => new Date(w.date) >= weekAgo);
        
        const weekCount = weekWorkouts.length;
        const weekMinutes = weekWorkouts.reduce((sum, w) => sum + (w.duration || 0), 0);
        const weekCalories = weekWorkouts.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);
        
        // Calculate streak
        let streak = 0;
        const sortedDates = [...new Set(workouts.map(w => w.date.split('T')[0]))].sort().reverse();
        
        for (let i = 0; i < sortedDates.length; i++) {
            const checkDate = new Date(now.getTime() - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            if (sortedDates.includes(checkDate)) streak++;
            else break;
        }
        
        document.getElementById('week-workouts-count').textContent = weekCount;
        document.getElementById('week-minutes').textContent = weekMinutes;
        document.getElementById('week-calories-burned').textContent = weekCalories;
        document.getElementById('week-streak').textContent = `🔥 ${streak}`;
        
        // Dynamic streak message
        const streakMsg = document.getElementById('streak-message');
        if (streak >= 7) streakMsg.textContent = 'Amazing! 🎉';
        else if (streak >= 3) streakMsg.textContent = 'Keep it up!';
        else streakMsg.textContent = 'Day Streak';
        
        // Weekly goal progress
        const weeklyGoal = 5;
        const goalPercent = Math.min((weekCount / weeklyGoal) * 100, 100);
        document.getElementById('workout-goal-bar').style.width = `${goalPercent}%`;
        
        // Display workouts
        const container = document.getElementById('workout-list');
        
        if (workouts.length === 0) {
            container.innerHTML = `
                <div class="empty" style="padding: 4rem 2rem;">
                    <i class="fas fa-dumbbell" style="font-size: 3rem; opacity: 0.3; margin-bottom: 1rem;"></i>
                    <h3 style="margin-bottom: 0.5rem; color: var(--text);">Start your fitness journey today</h3>
                    <p style="color: var(--text-light); margin-bottom: 1.5rem;">Track your workouts and watch your progress grow</p>
                    <button class="btn" onclick="openModal('workoutModal')">Add Your First Workout</button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = workouts.slice(-10).reverse().map(w => {
            const type = w.type || 'cardio';
            const intensity = w.intensity || 'medium';
            const location = w.location || 'home';
            const locationIcon = location === 'gym' ? '🏋️' : location === 'outdoor' ? '🌳' : '🏠';
            
            // Title case for workout name
            const name = (w.name || w.type).split(' ').map(word => 
                word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
            ).join(' ');
            
            return `
                <div class="workout-item ${type}">
                    <div class="workout-main">
                        <div class="workout-header">
                            <div class="workout-name">${name}</div>
                            <span class="workout-badge badge-${type}">${type.toUpperCase()}</span>
                        </div>
                        <div class="workout-details">
                            <div class="workout-detail">
                                <i class="fas fa-clock"></i>
                                <strong>${w.duration}min</strong>
                            </div>
                            <div class="workout-detail">
                                <i class="fas fa-fire"></i>
                                <strong>${w.caloriesBurned || 0}cal</strong>
                            </div>
                            <div class="workout-detail">
                                <span class="intensity-badge intensity-${intensity}">${intensity.toUpperCase()}</span>
                            </div>
                            <div class="workout-detail">
                                ${locationIcon} ${location.charAt(0).toUpperCase() + location.slice(1)}
                            </div>
                        </div>
                        ${w.notes ? `<div class="workout-notes">📝 ${w.notes}</div>` : ''}
                    </div>
                    <div class="workout-meta">
                        <div class="workout-date">${new Date(w.date).toLocaleDateString()}</div>
                        <div class="workout-actions">
                            <button class="delete-btn" onclick="deleteWorkout('${w._id || w.id}')" title="Delete">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        // Generate workouts recommendation
        generateWorkoutsRecommendation(weekCount, weekMinutes, streak);
    } catch (err) {
        console.error('Workouts load error:', err);
        document.getElementById('workout-list').innerHTML = '<p class="empty" style="color: var(--danger);"><i class="fas fa-exclamation-triangle"></i><br>Unable to load workouts. Please try again.</p>';
    }
}

async function addWorkout(e) {
    e.preventDefault();
    const form = e.target;
    const workout = {
        type: form.workoutType.value,
        name: form.workoutName.value,
        duration: parseInt(form.duration.value),
        caloriesBurned: parseInt(form.caloriesBurned.value) || 0,
        intensity: form.intensity.value,
        location: form.location.value,
        notes: form.notes.value
    };
    
    try {
        await fetch(`${API}/workouts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(workout)
        });
        
        closeModal('workoutModal');
        form.reset();
        await refreshAllSections();
    } catch (err) {
        alert('Failed to add workout');
    }
}

async function deleteWorkout(id) {
    if (!confirm('Delete this workout?')) return;
    
    try {
        await fetch(`${API}/workouts/${id}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        await refreshAllSections();
    } catch (err) {
        alert('Failed to delete workout');
    }
}

function editWorkout(id) {
    alert('Edit feature coming soon!');
}

// Water
async function addWater(glasses) {
    try {
        await fetch(`${API}/water`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ glasses })
        });
        await refreshAllSections();
    } catch (err) {
        console.error('Water add error:', err);
    }
}

// Progress
async function loadProgress() {
    try {
        const [progressRes, profileRes] = await Promise.all([
            fetch(`${API}/progress`, { credentials: 'include' }),
            fetch(`${API}/profile`, { credentials: 'include' })
        ]);
        
        if (!progressRes.ok) throw new Error('Failed to fetch progress');
        const progress = await progressRes.json();
        const profile = profileRes.ok ? await profileRes.json() : {};
        
        if (progress.length === 0) {
            document.getElementById('progress-empty').style.display = 'block';
            document.querySelector('.progress-grid').style.display = 'none';
            document.querySelector('.progress-goal').style.display = 'none';
            return;
        }
        
        document.getElementById('progress-empty').style.display = 'none';
        document.querySelector('.progress-grid').style.display = 'grid';
        document.querySelector('.progress-goal').style.display = 'block';
        
        const latest = progress[progress.length - 1];
        const previous = progress.length > 1 ? progress[progress.length - 2] : null;
        
        // Update goal section with profile data
        const goalMap = { 'lean-cut': 'Lean Cut', 'bulk': 'Bulk', 'maintain': 'Maintain' };
        const goalName = goalMap[profile.goal] || 'Lean Cut';
        document.querySelector('.progress-goal h3').textContent = `🎯 Goal: ${goalName}`;
        
        const metrics = ['weight', 'bodyfat', 'chest', 'waist', 'hips'];
        
        metrics.forEach(metric => {
            const value = latest[metric];
            const prevValue = previous ? previous[metric] : null;
            
            if (value) {
                const unit = metric === 'weight' ? 'kg' : metric === 'bodyfat' ? '%' : 'cm';
                document.getElementById(`${metric}-value`).textContent = `${value} ${unit}`;
                document.getElementById(`${metric}-date`).textContent = `Last updated: ${new Date(latest.date).toLocaleDateString()}`;
                
                // Change indicator
                if (prevValue && prevValue !== value) {
                    const change = value - prevValue;
                    const changeEl = document.getElementById(`${metric}-change`);
                    changeEl.textContent = `${Math.abs(change).toFixed(1)} ${unit}`;
                    changeEl.className = change > 0 ? 'progress-change positive' : 'progress-change negative';
                } else {
                    document.getElementById(`${metric}-change`).textContent = '';
                }
            } else {
                // No data state with clickable link
                const dateEl = document.getElementById(`${metric}-date`);
                dateEl.textContent = 'Update Now';
                dateEl.className = 'progress-date no-data';
                dateEl.onclick = () => openModal('progressModal');
            }
        });
        
        // Goal progress calculation based on goal type
        const currentWaist = latest.waist || 0;
        let targetWaist, startWaist, goalProgress = 0;
        
        if (profile.goal === 'lean-cut') {
            targetWaist = 30;
            startWaist = 35;
        } else if (profile.goal === 'bulk') {
            targetWaist = 40;
            startWaist = 35;
        } else {
            targetWaist = currentWaist || 35;
            startWaist = 35;
        }
        
        if (currentWaist > 0) {
            document.getElementById('goal-waist-current').textContent = `${currentWaist} cm`;
            
            if (profile.goal === 'lean-cut') {
                goalProgress = ((startWaist - currentWaist) / (startWaist - targetWaist)) * 100;
            } else if (profile.goal === 'bulk') {
                goalProgress = ((currentWaist - startWaist) / (targetWaist - startWaist)) * 100;
            }
            
            // Clamp progress between 0-100%
            goalProgress = Math.max(0, Math.min(100, goalProgress));
            
            document.getElementById('goal-waist-bar').style.width = `${goalProgress}%`;
            document.getElementById('goal-waist-percent').textContent = `${Math.round(goalProgress)}% done`;
        }
        
        // Update target waist display
        document.querySelector('.progress-goal p').innerHTML = `Target Waist: <strong>${targetWaist} cm</strong> | Current: <strong id="goal-waist-current">${currentWaist || '--'} cm</strong>`;
        
        // Generate progress recommendation
        generateProgressRecommendation(progress, goalName, currentWaist);
        
    } catch (err) {
        console.error('Progress load error:', err);
        const emptyEl = document.getElementById('progress-empty');
        if (emptyEl) {
            emptyEl.innerHTML = '<i class="fas fa-exclamation-triangle"></i><h3>Unable to load progress data</h3><p>Please check your connection and try again</p>';
            emptyEl.style.display = 'block';
        }
    }
}

async function addProgress(e) {
    e.preventDefault();
    const form = e.target;
    const data = {
        weight: parseFloat(form.weight.value) || null,
        bodyfat: parseFloat(form.bodyfat.value) || null,
        chest: parseFloat(form.chest.value) || null,
        waist: parseFloat(form.waist.value) || null,
        hips: parseFloat(form.hips.value) || null
    };
    
    // Remove null values
    Object.keys(data).forEach(key => data[key] === null && delete data[key]);
    
    if (Object.keys(data).length === 0) {
        alert('Please enter at least one measurement');
        return;
    }
    
    try {
        await fetch(`${API}/progress`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        
        closeModal('progressModal');
        form.reset();
        await refreshAllSections();
    } catch (err) {
        alert('Failed to save measurements');
    }
}

// Reports
async function loadReports() {
    try {
        // Fetch data from multiple endpoints
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        
        // Set date range
        const dateRangeEl = document.getElementById('report-date-range');
        if (dateRangeEl) {
            dateRangeEl.textContent = `Week: ${weekAgo.toLocaleDateString('en-GB', {day: 'numeric', month: 'short'})} – ${now.toLocaleDateString('en-GB', {day: 'numeric', month: 'short'})}`;
        }
        
        const [mealsRes, workoutsRes, progressRes] = await Promise.all([
            fetch(`${API}/meals`, { credentials: 'include' }),
            fetch(`${API}/workouts`, { credentials: 'include' }),
            fetch(`${API}/progress`, { credentials: 'include' })
        ]);
        
        const meals = await mealsRes.json();
        const workouts = await workoutsRes.json();
        const progress = await progressRes.json();
        
        // Filter for this week
        const weekMeals = meals.filter(m => new Date(m.date) >= weekAgo);
        const weekWorkouts = workouts.filter(w => new Date(w.date) >= weekAgo);
        
        // Group meals by day for proper averaging
        const mealsByDay = {};
        weekMeals.forEach(m => {
            const day = new Date(m.date).toDateString();
            if (!mealsByDay[day]) mealsByDay[day] = { calories: 0, protein: 0 };
            mealsByDay[day].calories += m.calories || 0;
            mealsByDay[day].protein += m.protein || 0;
        });
        
        const daysWithMeals = Object.keys(mealsByDay).length;
        const totalCalories = Object.values(mealsByDay).reduce((sum, d) => sum + d.calories, 0);
        const totalProtein = Object.values(mealsByDay).reduce((sum, d) => sum + d.protein, 0);
        
        // Calculate averages (only for days with data)
        const avgCalories = daysWithMeals > 0 ? Math.round(totalCalories / daysWithMeals) : 0;
        const avgProtein = daysWithMeals > 0 ? Math.round(totalProtein / daysWithMeals) : 0;
        const totalWorkoutMin = weekWorkouts.reduce((sum, w) => sum + (w.duration || 0), 0);
        const totalCaloriesBurned = weekWorkouts.reduce((sum, w) => sum + (w.caloriesBurned || 0), 0);
        
        // Weight change
        let weightChange = 0;
        if (progress.length >= 2) {
            const latest = progress[progress.length - 1];
            const weekOld = progress.find(p => new Date(p.date) <= weekAgo);
            if (latest.weight && weekOld && weekOld.weight) {
                weightChange = (latest.weight - weekOld.weight).toFixed(1);
            }
        }
        
        // Update overview cards
        document.getElementById('report-avg-cal').textContent = avgCalories;
        document.getElementById('report-avg-pro').textContent = `${avgProtein}g`;
        document.getElementById('report-workout-min').textContent = totalWorkoutMin;
        document.getElementById('report-weight-change').textContent = `${weightChange > 0 ? '+' : ''}${weightChange}kg`;
        
        // Workout summary
        document.getElementById('report-workout-count').textContent = weekWorkouts.length;
        document.getElementById('report-calories-burned').textContent = totalCaloriesBurned;
        
        // Most frequent workout type
        const typeCounts = {};
        weekWorkouts.forEach(w => {
            typeCounts[w.type] = (typeCounts[w.type] || 0) + 1;
        });
        const mostFrequent = Object.keys(typeCounts).length > 0
            ? Object.keys(typeCounts).reduce((a, b) => typeCounts[a] > typeCounts[b] ? a : b)
            : '--';
        document.getElementById('report-workout-type').textContent = mostFrequent !== '--' 
            ? mostFrequent.charAt(0).toUpperCase() + mostFrequent.slice(1) 
            : '--';
        
        // Goal progress
        const weeklyGoal = 5;
        const goalPercent = Math.min((weekWorkouts.length / weeklyGoal) * 100, 100);
        document.getElementById('report-goal-completed').textContent = `${weekWorkouts.length}/${weeklyGoal}`;
        document.getElementById('report-goal-percent').textContent = `${Math.round(goalPercent)}%`;
        document.getElementById('report-goal-bar').style.width = `${goalPercent}%`;
        
        // Generate dynamic insight
        let insight = '';
        const proteinTarget = 150;
        const calorieTarget = 2000;
        const workoutTarget = 5;
        
        if (weekWorkouts.length >= workoutTarget && avgProtein >= proteinTarget * 0.8) {
            insight = '🎉 Amazing consistency this week! You stayed on track with workouts and maintained excellent protein intake.';
        } else if (weekWorkouts.length >= workoutTarget && avgProtein < proteinTarget * 0.8) {
            insight = '💪 Great workout consistency! However, protein intake was below target. Try adding more protein-rich foods like chicken, eggs, or protein shakes.';
        } else if (weekWorkouts.length < workoutTarget && avgProtein >= proteinTarget * 0.8) {
            insight = '🍽 Excellent protein intake this week! Now focus on increasing workout frequency to meet your fitness goals.';
        } else if (avgCalories > calorieTarget * 1.2) {
            insight = '⚠️ Calorie intake exceeded target this week. Consider portion control and balanced meals to stay on track.';
        } else if (weekWorkouts.length > 0 || daysWithMeals > 0) {
            insight = '💡 Keep building consistency! Small daily actions lead to big results. Focus on hitting your weekly workout goal and protein targets.';
        } else {
            insight = 'Start tracking your meals and workouts to get personalized insights and recommendations for your fitness journey.';
        }
        
        document.getElementById('report-insight-text').textContent = insight;
        
        // Generate reports recommendation
        generateReportsRecommendation(weekWorkouts.length, avgCalories, avgProtein, calorieTarget, proteinTarget);
        
        // Show/hide empty state
        if (weekMeals.length === 0 && weekWorkouts.length === 0) {
            document.getElementById('report-empty').style.display = 'block';
            document.querySelector('.report-overview').style.opacity = '0.5';
        } else {
            document.getElementById('report-empty').style.display = 'none';
            document.querySelector('.report-overview').style.opacity = '1';
        }
        
    } catch (err) {
        console.error('Reports load error:', err);
        document.getElementById('report-insight-text').textContent = '⚠️ Unable to generate weekly report. Please ensure you have logged meals and workouts.';
    }
}

// Modals
function openModal(id) {
    document.getElementById(id).classList.add('active');
    if (id === 'mealModal') syncMealTypeTabs();
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

function syncMealTypeTabs(selectedType) {
    const mealForm = document.querySelector('#mealModal form');
    if (!mealForm) return;

    const mealTypeInput = mealForm.querySelector('input[name="mealType"]');
    const currentType = selectedType || mealTypeInput?.value;
    if (!mealTypeInput || !currentType) return;

    mealTypeInput.value = currentType;

    mealForm.querySelectorAll('.meal-type-tab').forEach((tab) => {
        tab.classList.toggle('active', tab.dataset.mealType === currentType);
    });
}

function initializeMealTypeTabs() {
    const mealForm = document.querySelector('#mealModal form');
    if (!mealForm) return;

    const mealTypeInput = mealForm.querySelector('input[name="mealType"]');
    if (!mealTypeInput) return;

    mealForm.querySelectorAll('.meal-type-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
            syncMealTypeTabs(tab.dataset.mealType);
        });
    });

    syncMealTypeTabs(mealTypeInput.value);
}

// Init
document.addEventListener('DOMContentLoaded', async () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

    const savedTheme = localStorage.getItem('habitly_clean_theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
        applyThemeClean(savedTheme);
    } else {
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        applyThemeClean(prefersDark ? 'dark' : 'light');
    }
    initializeCustomScrollbarClean();
    initializeMealTypeTabs();
    new ParticleSystemClean();

    const user = await checkAuth();
    if (user) {
        document.getElementById('profile-name').textContent = `${user.firstName} ${user.lastName}`.trim() || 'User';
        document.getElementById('profile-email').textContent = user.email || 'email@example.com';
        updateDropdownUserInfo();
        loadProfile();
        
        // Load saved profile image
        loadSavedProfileImage();
    }
    loadDashboard();
    startRealtimeRefresh();
    
    // Initialize nav slider
    setTimeout(() => {
        const activeTab = document.querySelector('.nav-tab.active');
        if (activeTab) updateNavSlider(activeTab);
    }, 100);
});

// Profile
async function loadProfile() {
    try {
        const res = await fetch(`${API}/profile`, { credentials: 'include' });
        if (!res.ok) throw new Error('Failed to fetch profile');
        const profile = await res.json();
        
        // Calculate completion
        const fields = ['age', 'height', 'weight', 'goal', 'activityLevel', 'calorieTarget', 'proteinTarget', 'workoutGoal'];
        const completed = fields.filter(f => profile[f]).length;
        const completionPercent = Math.round((completed / fields.length) * 100);
        
        document.getElementById('completion-percent').textContent = `${completionPercent}%`;
        document.getElementById('completion-fill').style.width = `${completionPercent}%`;
        
        // Basic info
        document.getElementById('profile-age').textContent = profile.age || '--';
        document.getElementById('profile-height').textContent = profile.height ? `${profile.height} cm` : '-- cm';
        document.getElementById('profile-weight').textContent = profile.weight ? `${profile.weight} kg` : '-- kg';
        
        // Calculate BMI
        if (profile.height && profile.weight) {
            const heightM = profile.height / 100;
            const bmi = (profile.weight / (heightM * heightM)).toFixed(1);
            document.getElementById('profile-bmi').textContent = bmi;
        } else {
            document.getElementById('profile-bmi').textContent = '--';
        }
        
        // Goal and activity
        const goalMap = { 'lean-cut': 'Lean Cut', 'bulk': 'Bulk', 'maintain': 'Maintain' };
        const activityMap = { 'sedentary': 'Sedentary', 'light': 'Light', 'moderate': 'Moderate', 'active': 'Active', 'very-active': 'Very Active' };
        
        document.getElementById('profile-goal').textContent = goalMap[profile.goal] || '--';
        document.getElementById('profile-activity').textContent = activityMap[profile.activityLevel] || '--';
        
        // Fitness targets
        document.getElementById('profile-cal-target').textContent = profile.calorieTarget || '2000';
        document.getElementById('profile-pro-target').textContent = profile.proteinTarget ? `${profile.proteinTarget}g` : '150g';
        document.getElementById('profile-workout-goal').textContent = profile.workoutGoal ? `${profile.workoutGoal} days` : '5 days';
        
    } catch (err) {
        console.error('Profile load error:', err);
        document.getElementById('completion-percent').textContent = '--';
    }
}

async function updateProfile(e) {
    e.preventDefault();
    const form = e.target;
    const data = {
        age: parseInt(form.age.value),
        height: parseFloat(form.height.value),
        weight: parseFloat(form.weight.value),
        goal: form.goal.value,
        activityLevel: form.activityLevel.value,
        calorieTarget: parseInt(form.calorieTarget.value),
        proteinTarget: parseInt(form.proteinTarget.value),
        workoutGoal: parseInt(form.workoutGoal.value)
    };
    
    try {
        await fetch(`${API}/profile`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        
        closeModal('profileModal');
        form.reset();
        await refreshAllSections();
    } catch (err) {
        alert('Failed to update profile');
    }
}


// Profile Dropdown Toggle
function toggleProfileDropdown() {
    const panel = document.getElementById('profileDropdownPanel');
    const trigger = document.querySelector('.profile-dropdown-trigger');
    
    panel.classList.toggle('active');
    trigger.classList.toggle('active');
}

// Helper function to get time ago
function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return date.toLocaleDateString();
}

// Load History Section
async function loadHistory() {
    const container = document.getElementById('historyList');
    container.innerHTML = '<div class="history-loading">Loading your activity...</div>';
    
    try {
        const [mealsRes, workoutsRes, progressRes] = await Promise.all([
            fetch(`${API}/meals`, { credentials: 'include' }),
            fetch(`${API}/workouts`, { credentials: 'include' }),
            fetch(`${API}/progress`, { credentials: 'include' })
        ]);
        
        const meals = await mealsRes.json();
        const workouts = await workoutsRes.json();
        const progress = await progressRes.json();
        
        // Combine and sort by date
        const activities = [
            ...meals.map(m => ({ type: 'meal', name: m.name, date: m.date, calories: m.calories, protein: m.protein })),
            ...workouts.map(w => ({ type: 'workout', name: w.name, date: w.date, duration: w.duration, caloriesBurned: w.caloriesBurned })),
            ...progress.map(p => ({ type: 'progress', name: 'Body Measurement Update', date: p.date, weight: p.weight }))
        ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 20);
        
        if (activities.length === 0) {
            container.innerHTML = `
                <div class="history-empty">
                    <i class="fas fa-history"></i>
                    <h3>No activity yet</h3>
                    <p>Start tracking your meals, workouts, and progress to see your history here</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = activities.map(activity => {
            const timeAgo = getTimeAgo(new Date(activity.date));
            const icon = activity.type === 'meal' ? 'utensils' : activity.type === 'workout' ? 'dumbbell' : 'chart-line';
            
            let detail = '';
            if (activity.type === 'meal') {
                detail = `${activity.calories} cal • ${activity.protein || 0}g protein`;
            } else if (activity.type === 'workout') {
                detail = `${activity.duration} min • ${activity.caloriesBurned || 0} cal burned`;
            } else {
                detail = activity.weight ? `Weight: ${activity.weight} kg` : 'Measurements updated';
            }
            
            return `
                <div class="history-item">
                    <div class="history-icon ${activity.type}">
                        <i class="fas fa-${icon}"></i>
                    </div>
                    <div class="history-content">
                        <div class="history-title">${activity.name}</div>
                        <div class="history-detail">${detail}</div>
                    </div>
                    <div class="history-time">${timeAgo}</div>
                </div>
            `;
        }).join('');
        
        // Generate history recommendation
        generateHistoryRecommendation(activities);
    } catch (err) {
        console.error('History load error:', err);
        container.innerHTML = '<div class="history-empty">Unable to load activity history</div>';
    }
}

// Close dropdown on outside click
document.addEventListener('click', function(event) {
    const panel = document.getElementById('profileDropdownPanel');
    const trigger = document.querySelector('.profile-dropdown-trigger');
    
    if (panel && trigger && !panel.contains(event.target) && !trigger.contains(event.target)) {
        panel.classList.remove('active');
        trigger.classList.remove('active');
    }
});

// Close dropdown on ESC key
document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        const panel = document.getElementById('profileDropdownPanel');
        const trigger = document.querySelector('.profile-dropdown-trigger');
        if (panel && trigger) {
            panel.classList.remove('active');
            trigger.classList.remove('active');
        }
    }
});

// Update dropdown user info
function updateDropdownUserInfo() {
    const userName = localStorage.getItem('userName') || 'User';
    const userEmail = localStorage.getItem('userEmail') || 'email@example.com';
    
    const dropdownName = document.getElementById('dropdown-name');
    const dropdownEmail = document.getElementById('dropdown-email');
    
    if (dropdownName) dropdownName.textContent = userName;
    if (dropdownEmail) dropdownEmail.textContent = userEmail;
}

// AI Chat Functions
function toggleAIChat() {
    const panel = document.getElementById('aiChatPanel');
    panel.classList.toggle('active');
}

function openAIQuickAssist() {
    toggleAIChat();
}

async function sendAIMessage() {
    const input = document.getElementById('aiChatInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Add user message
    addChatMessage(message, 'user');
    input.value = '';
    
    // Add loading message
    const loadingId = addChatMessage('Thinking...', 'ai', true);
    
    try {
        const res = await fetch(`${API}/chatbot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ message })
        });
        
        if (!res.ok) throw new Error('Failed to get response');
        
        const data = await res.json();
        
        // Remove loading message
        document.getElementById(loadingId)?.remove();
        
        // Add AI response
        addChatMessage(data.reply || 'I\'m here to help! Ask me about nutrition, workouts, or your progress.', 'ai');
    } catch (err) {
        console.error('AI chat error:', err);
        document.getElementById(loadingId)?.remove();
        addChatMessage('Sorry, I\'m having trouble connecting right now. Please try again.', 'ai');
    }
}

function addChatMessage(text, type, isLoading = false) {
    const messagesContainer = document.getElementById('aiChatMessages');
    const messageId = `msg-${Date.now()}`;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `ai-message ${type === 'user' ? 'user-message' : ''}`;
    messageDiv.id = messageId;
    
    const avatarHTML = type === 'user' 
        ? '<i class="fas fa-user"></i>'
        : '<img src="Screenshot_2026-03-04_001844-removebg-preview.png" alt="AI">';
    
    messageDiv.innerHTML = `
        <div class="ai-message-avatar">
            ${avatarHTML}
        </div>
        <div class="ai-message-content">
            <p>${text}</p>
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    return messageId;
}

// Smart Recommendation Functions
function generateDashboardRecommendation(data, profile, perfScore, calConsumed, proCurrent, currentWater, workoutLogged) {
    const calTarget = profile.calorieTarget || profile.targetCalories || data.macros?.targetCalories || 2000;
    const proTarget = profile.proteinTarget || profile.targetProtein || data.macros?.protein || 150;
    
    const calRemaining = Math.max(calTarget - calConsumed, 0);
    const proRemaining = Math.max(proTarget - proCurrent, 0);
    const waterRemaining = Math.max(8 - currentWater, 0);
    
    let recommendation = '';
    
    // Priority-based recommendations
    if (proCurrent < proTarget * 0.3 && calConsumed < calTarget * 0.6) {
        recommendation = `🚨 Critical: Add ${Math.ceil(proRemaining)}g protein + ${calRemaining} calories. Try: 200g chicken breast (${Math.ceil(proRemaining * 0.8)}g protein, ${Math.ceil(calRemaining * 0.4)} cal)`;
    } else if (proCurrent < proTarget * 0.5) {
        recommendation = `💪 Need ${Math.ceil(proRemaining)}g protein. Quick fix: 2 eggs (12g) + Greek yogurt (15g) + protein shake (25g)`;
    } else if (calRemaining > 500) {
        recommendation = `🍽️ ${calRemaining} calories remaining. Suggestion: Oats (150cal) + banana (100cal) + nuts (200cal)`;
    } else if (!workoutLogged && new Date().getHours() < 20) {
        recommendation = `🏋️ No workout yet. Quick options: 20min walk (80cal), 15min HIIT (120cal), or bodyweight exercises`;
    } else if (waterRemaining > 4) {
        recommendation = `💧 Drink ${waterRemaining} more glasses. Set hourly reminders or add lemon/cucumber for flavor`;
    } else if (perfScore >= 85) {
        recommendation = `🎯 ${perfScore}% performance! Tomorrow's focus: maintain protein (${proTarget}g) and add 10min extra workout`;
    } else {
        recommendation = `📊 ${perfScore}% today. Priority: ${proRemaining > 20 ? 'protein' : calRemaining > 300 ? 'calories' : 'consistency'}`;
    }
    
    document.getElementById('dashboard-rec-text').textContent = recommendation;
}

function generateMealsRecommendation(totalCal, totalPro, calTarget, proTarget) {
    const proRemaining = Math.max(proTarget - totalPro, 0);
    const calRemaining = Math.max(calTarget - totalCal, 0);
    const currentHour = new Date().getHours();
    
    let recommendation = '';
    
    if (totalPro >= proTarget && totalCal >= calTarget * 0.9 && totalCal <= calTarget * 1.1) {
        recommendation = `✅ Perfect! Targets hit: ${totalPro}g/${proTarget}g protein, ${totalCal}/${calTarget} calories. Maintain this balance tomorrow.`;
    } else if (proRemaining > 30 && currentHour < 18) {
        recommendation = `🥩 Need ${proRemaining}g protein. Evening meal ideas: Salmon (25g) + quinoa, or chicken stir-fry (30g)`;
    } else if (proRemaining > 15 && currentHour >= 18) {
        recommendation = `🥛 Late protein boost needed: ${proRemaining}g. Try: Casein shake (25g) or Greek yogurt (15g) + nuts (5g)`;
    } else if (calRemaining > 400 && currentHour < 16) {
        recommendation = `🍽️ ${calRemaining} calories left. Balanced snack: Apple (80cal) + peanut butter (190cal) + whole grain crackers (120cal)`;
    } else if (totalCal > calTarget * 1.15) {
        const excess = totalCal - calTarget;
        recommendation = `⚠️ ${excess} calories over target. Tomorrow: reduce portions by 20% or add 30min cardio to burn excess`;
    } else if (calRemaining > 200 && currentHour >= 19) {
        recommendation = `🌙 Late calories (${calRemaining}). Light options: Cottage cheese (100cal) or herbal tea + small fruit (80cal)`;
    } else {
        recommendation = `📈 Progress: ${Math.round((totalPro/proTarget)*100)}% protein, ${Math.round((totalCal/calTarget)*100)}% calories. Keep consistent logging!`;
    }
    
    document.getElementById('meals-rec-text').textContent = recommendation;
}

function generateWorkoutsRecommendation(weekCount, weekMinutes, streak) {
    const weeklyGoal = 5;
    const remaining = Math.max(weeklyGoal - weekCount, 0);
    const avgDuration = weekCount > 0 ? Math.round(weekMinutes / weekCount) : 0;
    const currentDay = new Date().getDay(); // 0=Sunday, 6=Saturday
    const daysLeft = 7 - currentDay;
    
    let recommendation = '';
    
    if (streak >= 10) {
        recommendation = `🏆 ${streak}-day streak! Elite level! Challenge: Add 5min to next workout or try new exercise variation`;
    } else if (weekCount >= weeklyGoal && avgDuration >= 30) {
        recommendation = `💪 Goal exceeded! ${weekCount}/${weeklyGoal} workouts, ${avgDuration}min avg. Next: increase intensity or try advanced movements`;
    } else if (remaining > 0 && daysLeft >= remaining) {
        recommendation = `🎯 ${remaining} workouts needed in ${daysLeft} days. Schedule: ${remaining === 1 ? 'Tomorrow' : 'Every other day'}. Target: ${avgDuration || 30}min sessions`;
    } else if (remaining > daysLeft && daysLeft > 0) {
        recommendation = `⚡ Behind schedule! Need ${remaining} workouts in ${daysLeft} days. Plan: 2 shorter sessions (15-20min) or 1 longer (45min)`;
    } else if (weekMinutes < 90) {
        recommendation = `⏱️ Only ${weekMinutes}min this week. Quick wins: 3x 20min sessions = 60min. Try: Mon/Wed/Fri routine`;
    } else if (streak === 0) {
        recommendation = `🚀 Start today! Beginner plan: 15min bodyweight (push-ups, squats, planks) or 20min walk`;
    } else {
        recommendation = `📊 ${weekCount} workouts, ${weekMinutes}min total. Consistency tip: Same time daily builds habit faster`;
    }
    
    document.getElementById('workouts-rec-text').textContent = recommendation;
}

function generateProgressRecommendation(progress, goalName, currentWaist) {
    let recommendation = '';
    
    if (progress.length === 0) {
        recommendation = '📏 First measurement needed! Track: weight, waist, chest. Weekly updates show real progress trends.';
    } else if (progress.length === 1) {
        recommendation = '📈 Baseline set! Next measurement in 7 days will show your first progress trend. Stay consistent!';
    } else {
        const latest = progress[progress.length - 1];
        const previous = progress[progress.length - 2];
        const daysSince = Math.floor((new Date(latest.date) - new Date(previous.date)) / (1000 * 60 * 60 * 24));
        
        if (daysSince > 10) {
            recommendation = `⏰ ${daysSince} days since last update. Weekly tracking (every 7 days) gives better progress insights.`;
        } else if (goalName === 'Lean Cut' && currentWaist > 0) {
            if (currentWaist <= 32) {
                recommendation = `🎯 Excellent! Waist: ${currentWaist}cm (target: 30cm). Focus: maintain deficit, add 10min cardio daily`;
            } else if (currentWaist <= 35) {
                recommendation = `💪 Progress! Waist: ${currentWaist}cm. Strategy: increase protein to ${Math.ceil(currentWaist * 4.5)}g, reduce carbs by 20%`;
            } else {
                recommendation = `🔥 Start strong! Waist: ${currentWaist}cm. Plan: 500cal deficit, 30min cardio 4x/week, track daily`;
            }
        } else if (goalName === 'Bulk' && currentWaist > 0) {
            if (currentWaist >= 38) {
                recommendation = `🏗️ Building! Waist: ${currentWaist}cm. Focus: progressive overload, ${Math.ceil(currentWaist * 6)}g protein daily`;
            } else {
                recommendation = `📈 Lean bulk phase. Waist: ${currentWaist}cm. Strategy: +300cal surplus, strength training 4x/week`;
            }
        } else {
            recommendation = `📊 ${progress.length} measurements logged. Trend analysis needs 4+ data points. Keep weekly tracking!`;
        }
    }
    
    document.getElementById('progress-rec-text').textContent = recommendation;
}

function generateReportsRecommendation(weekWorkouts, avgCalories, avgProtein, calorieTarget, proteinTarget) {
    const proteinScore = Math.round((avgProtein / proteinTarget) * 100);
    const calorieScore = avgCalories > 0 ? Math.round(100 - Math.abs(avgCalories - calorieTarget) / calorieTarget * 100) : 0;
    const workoutScore = Math.round((weekWorkouts / 5) * 100);
    const overallScore = Math.round((proteinScore + calorieScore + workoutScore) / 3);
    
    let recommendation = '';
    
    if (overallScore >= 85) {
        recommendation = `🏆 Elite week! ${overallScore}% score. Next level: Add 1 new exercise or increase protein to ${proteinTarget + 10}g daily`;
    } else if (workoutScore < 60 && proteinScore >= 80) {
        recommendation = `💪 Nutrition strong (${proteinScore}%), workouts need work (${workoutScore}%). Plan: 4x 25min sessions this week`;
    } else if (proteinScore < 60 && workoutScore >= 80) {
        recommendation = `🏋️ Great workouts (${workoutScore}%), boost protein (${proteinScore}%). Target: ${Math.ceil(proteinTarget - avgProtein)}g more daily`;
    } else if (avgCalories > calorieTarget * 1.2) {
        const excess = Math.round(avgCalories - calorieTarget);
        recommendation = `⚖️ Calories high: ${avgCalories} vs ${calorieTarget} target. Cut ${excess} daily or add ${Math.ceil(excess/10)}min cardio`;
    } else if (avgCalories < calorieTarget * 0.8) {
        const deficit = Math.round(calorieTarget - avgCalories);
        recommendation = `🍽️ Calories low: ${avgCalories} vs ${calorieTarget}. Add ${deficit} daily: nuts (200cal) + fruit (100cal)`;
    } else if (overallScore < 50) {
        recommendation = `🚀 Fresh start! Focus: 3 workouts + ${proteinTarget}g protein + ${calorieTarget} calories. Small wins build momentum`;
    } else {
        recommendation = `📊 ${overallScore}% weekly score. Biggest opportunity: ${workoutScore < proteinScore ? 'more workouts' : 'better nutrition'}`;
    }
    
    document.getElementById('reports-rec-text').textContent = recommendation;
}

function generateHistoryRecommendation(activities) {
    let recommendation = '';
    
    if (activities.length === 0) {
        recommendation = '📝 Start tracking! Log 1 meal + 1 workout today to begin building your success patterns.';
    } else {
        // Analyze patterns
        const mealCount = activities.filter(a => a.type === 'meal').length;
        const workoutCount = activities.filter(a => a.type === 'workout').length;
        const progressCount = activities.filter(a => a.type === 'progress').length;
        
        // Check recent activity (last 3 days)
        const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
        const recentActivities = activities.filter(a => new Date(a.date) >= threeDaysAgo);
        
        if (recentActivities.length === 0) {
            recommendation = `⚠️ No activity in 3 days! Last logged: ${activities[0]?.name}. Quick restart: log today's breakfast + 15min walk`;
        } else if (mealCount > workoutCount * 3) {
            recommendation = `🍽️ Strong meal tracking (${mealCount} entries)! Balance with more workouts. Current ratio: ${Math.round(mealCount/Math.max(workoutCount,1))}:1`;
        } else if (workoutCount > mealCount) {
            recommendation = `💪 Great workout consistency (${workoutCount} sessions)! Add meal logging for complete picture. Target: 3 meals/day`;
        } else if (progressCount === 0 && activities.length >= 10) {
            recommendation = `📏 ${activities.length} activities logged but no measurements! Add weekly body stats for progress tracking`;
        } else if (activities.length >= 30) {
            const avgDaily = Math.round(activities.length / 30);
            recommendation = `📊 Excellent tracking! ${activities.length} entries (${avgDaily}/day avg). Pattern analysis: most active on ${getMostActiveDay(activities)}`;
        } else {
            recommendation = `📈 Building momentum! ${activities.length} activities logged. Goal: 1 meal + 1 workout daily for complete tracking`;
        }
    }
    
    document.getElementById('history-rec-text').textContent = recommendation;
}

// Helper function for history analysis
function getMostActiveDay(activities) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayCounts = {};
    
    activities.forEach(activity => {
        const day = new Date(activity.date).getDay();
        dayCounts[day] = (dayCounts[day] || 0) + 1;
    });
    
    const mostActiveDay = Object.keys(dayCounts).reduce((a, b) => dayCounts[a] > dayCounts[b] ? a : b, 0);
    return days[mostActiveDay] || 'weekdays';
}

// Profile Image Upload Functions
let cropCanvas, cropCtx, originalImage, cropData;

function openImageUpload() {
    document.getElementById('imageUpload').click();
}

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
        alert('Please select a valid image file.');
        return;
    }
    
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
        alert('Image size should be less than 5MB.');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        originalImage = new Image();
        originalImage.onload = function() {
            openCropModal();
            initializeCrop();
        };
        originalImage.src = e.target.result;
    };
    
    reader.readAsDataURL(file);
}

function openCropModal() {
    document.getElementById('cropModal').classList.add('active');
    
    // Initialize canvas
    cropCanvas = document.getElementById('cropCanvas');
    cropCtx = cropCanvas.getContext('2d');
    
    // Set up crop data
    cropData = {
        x: 50,
        y: 50,
        width: 200,
        height: 200,
        isDragging: false,
        dragStart: { x: 0, y: 0 }
    };
    
    // Add event listeners
    cropCanvas.addEventListener('mousedown', startCrop);
    cropCanvas.addEventListener('mousemove', updateCrop);
    cropCanvas.addEventListener('mouseup', endCrop);
    cropCanvas.addEventListener('mouseleave', endCrop);
}

function closeCropModal() {
    document.getElementById('cropModal').classList.remove('active');
    
    // Remove event listeners
    if (cropCanvas) {
        cropCanvas.removeEventListener('mousedown', startCrop);
        cropCanvas.removeEventListener('mousemove', updateCrop);
        cropCanvas.removeEventListener('mouseup', endCrop);
        cropCanvas.removeEventListener('mouseleave', endCrop);
    }
}

function initializeCrop() {
    if (!originalImage || !cropCanvas) return;
    
    const canvasSize = 300;
    cropCanvas.width = canvasSize;
    cropCanvas.height = canvasSize;
    
    // Calculate image scaling to fit canvas
    const scale = Math.min(canvasSize / originalImage.width, canvasSize / originalImage.height);
    const scaledWidth = originalImage.width * scale;
    const scaledHeight = originalImage.height * scale;
    const offsetX = (canvasSize - scaledWidth) / 2;
    const offsetY = (canvasSize - scaledHeight) / 2;
    
    // Store scaling info
    cropData.scale = scale;
    cropData.offsetX = offsetX;
    cropData.offsetY = offsetY;
    cropData.scaledWidth = scaledWidth;
    cropData.scaledHeight = scaledHeight;
    
    // Center crop area
    const cropSize = Math.min(scaledWidth, scaledHeight) * 0.7;
    cropData.x = offsetX + (scaledWidth - cropSize) / 2;
    cropData.y = offsetY + (scaledHeight - cropSize) / 2;
    cropData.width = cropSize;
    cropData.height = cropSize;
    
    drawCrop();
}

function drawCrop() {
    if (!cropCtx || !originalImage) return;
    
    const canvasSize = 300;
    
    // Clear canvas
    cropCtx.clearRect(0, 0, canvasSize, canvasSize);
    
    // Draw image
    cropCtx.drawImage(
        originalImage,
        cropData.offsetX,
        cropData.offsetY,
        cropData.scaledWidth,
        cropData.scaledHeight
    );
    
    // Draw overlay
    cropCtx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    cropCtx.fillRect(0, 0, canvasSize, canvasSize);
    
    // Clear crop area
    cropCtx.globalCompositeOperation = 'destination-out';
    cropCtx.fillRect(cropData.x, cropData.y, cropData.width, cropData.height);
    
    // Reset composite operation
    cropCtx.globalCompositeOperation = 'source-over';
    
    // Draw crop border
    cropCtx.strokeStyle = '#667eea';
    cropCtx.lineWidth = 2;
    cropCtx.strokeRect(cropData.x, cropData.y, cropData.width, cropData.height);
    
    // Draw corner handles
    const handleSize = 8;
    cropCtx.fillStyle = '#667eea';
    
    // Top-left
    cropCtx.fillRect(cropData.x - handleSize/2, cropData.y - handleSize/2, handleSize, handleSize);
    // Top-right
    cropCtx.fillRect(cropData.x + cropData.width - handleSize/2, cropData.y - handleSize/2, handleSize, handleSize);
    // Bottom-left
    cropCtx.fillRect(cropData.x - handleSize/2, cropData.y + cropData.height - handleSize/2, handleSize, handleSize);
    // Bottom-right
    cropCtx.fillRect(cropData.x + cropData.width - handleSize/2, cropData.y + cropData.height - handleSize/2, handleSize, handleSize);
}

function startCrop(e) {
    const rect = cropCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Check if click is inside crop area
    if (x >= cropData.x && x <= cropData.x + cropData.width &&
        y >= cropData.y && y <= cropData.y + cropData.height) {
        cropData.isDragging = true;
        cropData.dragStart = { x: x - cropData.x, y: y - cropData.y };
    }
}

function updateCrop(e) {
    if (!cropData.isDragging) return;
    
    const rect = cropCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Update crop position
    cropData.x = Math.max(cropData.offsetX, Math.min(x - cropData.dragStart.x, cropData.offsetX + cropData.scaledWidth - cropData.width));
    cropData.y = Math.max(cropData.offsetY, Math.min(y - cropData.dragStart.y, cropData.offsetY + cropData.scaledHeight - cropData.height));
    
    drawCrop();
}

function endCrop() {
    cropData.isDragging = false;
}

function applyCrop() {
    if (!originalImage || !cropData) return;
    
    // Create a new canvas for the cropped image
    const outputCanvas = document.createElement('canvas');
    const outputCtx = outputCanvas.getContext('2d');
    
    const outputSize = 200; // Final image size
    outputCanvas.width = outputSize;
    outputCanvas.height = outputSize;
    
    // Calculate source coordinates on original image
    const sourceX = (cropData.x - cropData.offsetX) / cropData.scale;
    const sourceY = (cropData.y - cropData.offsetY) / cropData.scale;
    const sourceWidth = cropData.width / cropData.scale;
    const sourceHeight = cropData.height / cropData.scale;
    
    // Draw cropped image
    outputCtx.drawImage(
        originalImage,
        sourceX, sourceY, sourceWidth, sourceHeight,
        0, 0, outputSize, outputSize
    );
    
    // Convert to data URL
    const croppedImageData = outputCanvas.toDataURL('image/jpeg', 0.9);
    
    // Update profile image
    updateProfileImage(croppedImageData);
    
    // Close modal
    closeCropModal();
}

function updateProfileImage(imageData) {
    const profileImage = document.getElementById('profile-image');
    const profileIcon = document.getElementById('profile-icon');
    
    if (profileImage && profileIcon) {
        profileImage.src = imageData;
        profileImage.style.display = 'block';
        profileIcon.style.display = 'none';
        
        // Save to localStorage for persistence
        localStorage.setItem('habitly_profile_image', imageData);
        
        // Also update dropdown avatar if it exists
        updateDropdownAvatar(imageData);
    }
}

function updateDropdownAvatar(imageData) {
    const dropdownAvatar = document.querySelector('.profile-dropdown-avatar');
    const profileFabAvatar = document.querySelector('.profile-fab-avatar');
    
    if (dropdownAvatar) {
        dropdownAvatar.innerHTML = `<img src="${imageData}" alt="Profile" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`;
    }
    
    if (profileFabAvatar) {
        profileFabAvatar.innerHTML = `<img src="${imageData}" alt="Profile" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`;
    }
}

function loadSavedProfileImage() {
    const savedImage = localStorage.getItem('habitly_profile_image');
    if (savedImage) {
        const profileImage = document.getElementById('profile-image');
        const profileIcon = document.getElementById('profile-icon');
        
        if (profileImage && profileIcon) {
            profileImage.src = savedImage;
            profileImage.style.display = 'block';
            profileIcon.style.display = 'none';
            
            // Update dropdown avatar
            updateDropdownAvatar(savedImage);
        }
    }
}
