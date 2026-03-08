const API_BASE = '/api';
let currentWaterIntake = 0;
let aiService;
let trackerLabelRevealTimer;
let backSignoutInProgress = false;
let backSignoutHandlerAttached = false;
let latestDashboardModel = null;
let latestWeekModel = null;

function updateNeoRailIndicator(targetButton = null) {
    const rail = document.querySelector('.neo-rail');
    const indicator = rail ? rail.querySelector('.neo-rail-indicator') : null;
    if (!rail || !indicator) return;

    const activeButton = targetButton || rail.querySelector('.neo-rail-btn.is-active');
    if (!activeButton) return;

    const railRect = rail.getBoundingClientRect();
    const buttonRect = activeButton.getBoundingClientRect();
    const offsetLeft = buttonRect.left - railRect.left;

    indicator.style.width = `${buttonRect.width}px`;
    indicator.style.transform = `translateX(${offsetLeft}px)`;
}

async function ensureAuthenticated() {
    try {
        const response = await fetch(`${API_BASE}/auth/me`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error('unauthorized');
        const payload = await response.json();
        if (!payload || !payload.user) throw new Error('unauthorized');

        localStorage.setItem('userLoggedIn', 'true');
        localStorage.setItem('userEmail', payload.user.email || '');
        localStorage.setItem('userName', [payload.user.firstName, payload.user.lastName].filter(Boolean).join(' '));
        return payload.user;
    } catch {
        window.location.href = 'index.html';
        return null;
    }
}

function clearClientSessionState() {
    [
        'userLoggedIn',
        'userEmail',
        'userName',
        'userPhone'
    ].forEach((key) => localStorage.removeItem(key));
    sessionStorage.removeItem('showPostLoginOffer');
}

async function logoutAndExitToLanding() {
    if (backSignoutInProgress) return;
    backSignoutInProgress = true;

    clearClientSessionState();

    try {
        await fetch(`${API_BASE}/auth/logout`, {
            method: 'POST',
            credentials: 'include',
            keepalive: true
        });
    } catch {
        // Ignore network errors and still force local sign-out navigation.
    }

    window.location.replace('index.html?signed_out=1');
}

function setupBackButtonSignout() {
    if (backSignoutHandlerAttached) return;
    backSignoutHandlerAttached = true;

    if (window.history && typeof window.history.pushState === 'function') {
        window.history.pushState({ habitlyDashboardEntry: true }, '', window.location.href);
    }

    window.addEventListener('popstate', (event) => {
        if (event.state && event.state.habitlyDashboardEntry) return;
        if (window.location.hash) return;
        logoutAndExitToLanding();
    });
}

function runAppEntryLoader() {
    return Promise.resolve();
}

function runPostLoginOffer() {
    const offer = document.getElementById('postLoginOffer');
    const cta = document.getElementById('offerContinueBtn');
    const closeBtn = document.getElementById('offerCloseBtn');
    const skipBtn = document.getElementById('offerSkipBtn');
    const pricingWrap = document.getElementById('offerPricing');
    const benefitsList = document.getElementById('offerBenefitsList');
    const compareRows = document.getElementById('offerCompareRows');
    const offerTagline = document.getElementById('offerTagline');
    const forcePreview = new URLSearchParams(window.location.search).get('previewOffer') === '1';
    const shouldShow = forcePreview
        || sessionStorage.getItem('showPostLoginOffer') === 'true'
        || localStorage.getItem('userLoggedIn') === 'true';

    if (!offer) return Promise.resolve();

    if (!shouldShow) {
        offer.classList.remove('active');
        document.body.classList.remove('offer-active');
        return Promise.resolve();
    }

    document.body.classList.add('offer-active');
    requestAnimationFrame(() => {
        offer.classList.add('active');
    });

    let selectedPrice = '1499';
    const planDetails = {
        '0': {
            name: 'Basic',
            benefits: [
                'Basic calorie tracking and water/workout logging.',
                'Simple health dashboard with essential metrics.'
            ],
            tagline: 'Basic plan is free forever.',
            rows: [
                { label: 'Basic Calorie Tracking', selected: true, free: true },
                { label: 'Water & Workout Tracking', selected: true, free: true },
                { label: 'Snap Meal Tracking via Photo', selected: false, free: false },
                { label: 'Macro & Micro Nutrient Analysis', selected: false, free: false },
                { label: 'Meal Insights & Weekly Reports', selected: false, free: false },
                { label: 'AI Health Assistant (Advanced)', selected: false, free: false }
            ]
        },
        '1499': {
            name: 'Pro',
            benefits: [
                'Everything in Basic + smart nutrition and AI insights.',
                'Balanced upgrade with advanced tracking and reports.'
            ],
            tagline: 'Pro gives more than Basic, at a fair price.',
            rows: [
                { label: 'Basic Calorie Tracking', selected: true, free: true },
                { label: 'Water & Workout Tracking', selected: true, free: true },
                { label: 'Snap Meal Tracking via Photo', selected: true, free: false },
                { label: 'Macro & Micro Nutrient Analysis', selected: true, free: false },
                { label: 'Meal Insights & Weekly Reports', selected: true, free: false },
                { label: 'AI Health Assistant (Advanced)', selected: false, free: false }
            ]
        },
        '2499': {
            name: 'Plus',
            benefits: [
                'Full benefits access: all premium insights, AI, and analysis.',
                'Best experience with complete health intelligence.'
            ],
            tagline: 'Plus unlocks the full Habitly experience.',
            rows: [
                { label: 'Basic Calorie Tracking', selected: true, free: true },
                { label: 'Water & Workout Tracking', selected: true, free: true },
                { label: 'Snap Meal Tracking via Photo', selected: true, free: false },
                { label: 'Macro & Micro Nutrient Analysis', selected: true, free: false },
                { label: 'Meal Insights & Weekly Reports', selected: true, free: false },
                { label: 'AI Health Assistant (Advanced)', selected: true, free: false }
            ]
        }
    };

    const renderPlanDetails = (price) => {
        const details = planDetails[price] || planDetails['1499'];

        if (benefitsList) {
            benefitsList.innerHTML = details.benefits
                .map((item, index) => `<p style="--i:${index}"><i class="fas fa-check"></i> ${item}</p>`)
                .join('');
        }

        if (offerTagline) {
            offerTagline.textContent = details.tagline;
        }

        if (compareRows) {
            compareRows.innerHTML = details.rows.map((row, index) => {
                const selectedIcon = row.selected ? 'fa-check ok' : 'fa-times no';
                const freeIcon = row.free ? 'fa-check ok' : 'fa-lock no lock';
                return `
                <div class="offer-compare-row" style="--i:${index}">
                    <span>${row.label}</span>
                    <i class="fas ${selectedIcon}"></i>
                    <i class="fas ${freeIcon}"></i>
                </div>
            `;
            }).join('');
        }
    };

    const updateCtaText = () => {
        const planName = (planDetails[selectedPrice] && planDetails[selectedPrice].name) || 'Pro';
        if (!cta) return;
        if (selectedPrice === '0') {
            cta.textContent = 'Continue with Basic (Free)';
            return;
        }
        cta.textContent = `Get ${planName} at Rs.${selectedPrice}/yr`;
    };

    renderPlanDetails(selectedPrice);
    updateCtaText();

    if (pricingWrap) {
        pricingWrap.querySelectorAll('.offer-price-option').forEach(option => {
            option.addEventListener('click', () => {
                pricingWrap.querySelectorAll('.offer-price-option').forEach(item => item.classList.remove('selected'));
                option.classList.add('selected');
                selectedPrice = option.dataset.price || '1499';
                renderPlanDetails(selectedPrice);
                updateCtaText();
            });
        });
    }

    return new Promise(resolve => {
        const closeOffer = () => {
            if (offer.classList.contains('closing')) return;

            offer.classList.add('closing');
            document.body.classList.add('offer-closing');

            setTimeout(() => {
                offer.classList.remove('active');
                offer.classList.remove('closing');
                document.body.classList.remove('offer-active');
                document.body.classList.remove('offer-closing');
                resolve();
            }, 400);
        };

        if (cta) cta.addEventListener('click', closeOffer, { once: true });
        if (closeBtn) closeBtn.addEventListener('click', closeOffer, { once: true });
        if (skipBtn) skipBtn.addEventListener('click', closeOffer, { once: true });
    });
}

// Premium Dashboard Functions
function showDetailPanel(cardType) {
    // Remove active class from all cards
    document.querySelectorAll('.glass-card').forEach(card => {
        card.classList.remove('active');
    });
    
    // Add active class to clicked card
    const clickedCard = document.querySelector(`[data-card="${cardType}"]`);
    if (clickedCard) {
        clickedCard.classList.add('active');
    }
    
    // Hide all detail views
    document.querySelectorAll('.detail-view').forEach(view => {
        view.style.display = 'none';
    });
    
    // Show selected detail view
    const detailView = document.getElementById(`${cardType}-detail`);
    if (detailView) {
        detailView.style.display = 'block';
    }
    
    // Update panel title
    const titles = {
        calories: 'Daily Calories',
        protein: 'Protein Intake',
        workout: 'Gym Sessions',
        water: 'Water Tracker',
        weight: 'Weight Progress',
        score: 'Weekly Score'
    };
    
    const panelTitle = document.getElementById('panel-title');
    if (panelTitle && titles[cardType]) {
        panelTitle.textContent = titles[cardType];
    }
    
    // Show detail panel on mobile
    const detailPanel = document.querySelector('.detail-panel');
    if (window.innerWidth <= 768 && detailPanel) {
        detailPanel.classList.add('active');
    }
}

function closeDetailPanel() {
    // Remove active class from all cards
    document.querySelectorAll('.glass-card').forEach(card => {
        card.classList.remove('active');
    });
    
    // Hide detail panel on mobile
    const detailPanel = document.querySelector('.detail-panel');
    if (detailPanel) {
        detailPanel.classList.remove('active');
    }
    
    // Show default calories view
    setTimeout(() => {
        showDetailPanel('calories');
    }, 300);
}

// Initialize dashboard with default view
function initializePremiumDashboard() {
    // Show calories detail by default
    showDetailPanel('calories');
    
    // Add smooth animations
    const cards = document.querySelectorAll('.glass-card');
    cards.forEach((card, index) => {
        card.style.animationDelay = `${index * 0.1}s`;
        card.classList.add('card-animate-in');
    });
}

// Add animation CSS
const dashboardStyle = document.createElement('style');
dashboardStyle.textContent = `
    @keyframes cardAnimateIn {
        from {
            opacity: 0;
            transform: translateY(30px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }
    
    .card-animate-in {
        animation: cardAnimateIn 0.6s ease forwards;
    }
`;
document.head.appendChild(dashboardStyle);

function initializeInternalTheme() {
    const toggle = document.getElementById('internalThemeToggle');
    if (!toggle) return;

    const saved = localStorage.getItem('habitlyTheme');
    if (saved === 'dark' || saved === 'light') {
        document.documentElement.setAttribute('data-theme', saved);
        toggle.innerHTML = saved === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    }

    toggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('habitlyTheme', next);
        toggle.innerHTML = next === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    });
}

function initializeAppScrollProgress() {
    const fill = document.getElementById('appScrollProgressFill');
    if (!fill) return;
    const update = () => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const percent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        fill.style.width = `${clamp(percent, 0, 100)}%`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
}

function initializeTopbarMotion() {
    const topbar = document.getElementById('internalTopbar');
    if (!topbar) return;
    const sync = () => {
        const y = window.scrollY || document.documentElement.scrollTop || 0;
        if (y > 24) topbar.classList.add('is-condensed');
        else topbar.classList.remove('is-condensed');
    };
    sync();
    window.addEventListener('scroll', sync, { passive: true });
}

function revealInSection(section) {
    if (!section) return;
    const targets = section.querySelectorAll('.section-header, .tool-card, .meal-category, .workout-card, .recent-workouts, .profile-form, .chart-container, .ai-insights, .ai-recommendations-full, .ai-chatbot, .phase-shell');
    targets.forEach((node, index) => {
        node.classList.add('reveal-on-enter');
        node.style.transitionDelay = `${Math.min(index * 35, 280)}ms`;
        requestAnimationFrame(() => node.classList.add('is-visible'));
    });
}

function showSection(sectionName, triggerElement = null) {
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    document.querySelectorAll('.neo-rail-btn, .climate-rail-btn').forEach(button => {
        button.classList.remove('is-active');
    });
    
    const targetSection = document.getElementById(sectionName);
    if (!targetSection) return;
    targetSection.classList.add('active');
    revealInSection(targetSection);

    if (triggerElement) {
        if (triggerElement.classList.contains('nav-link')) {
            triggerElement.classList.add('active');
        } else if (triggerElement.classList.contains('neo-rail-btn') || triggerElement.classList.contains('climate-rail-btn')) {
            triggerElement.classList.add('is-active');
            updateNeoRailIndicator(triggerElement);
        }
    } else {
        const activeLink = document.querySelector(`.nav-link[onclick*="showSection('${sectionName}')"]`);
        if (activeLink) activeLink.classList.add('active');
        const activeRailButton = document.querySelector(`.neo-rail-btn[onclick*="showSection('${sectionName}')"], .climate-rail-btn[onclick*="showSection('${sectionName}')"]`);
        if (activeRailButton) {
            activeRailButton.classList.add('is-active');
            updateNeoRailIndicator(activeRailButton);
        }
    }
    
    if (sectionName === 'dashboard') loadDashboard();
    if (sectionName === 'meals') loadMeals();
    if (sectionName === 'workouts') loadWorkouts();
    if (sectionName === 'progress') loadProgress();
    if (sectionName === 'ai-coach') loadAICoach();
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = value;
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function toNumber(value, fallback = 0) {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
}

function getTodayISO() {
    return new Date().toISOString().split('T')[0];
}

function getLast7Dates() {
    const today = new Date();
    const dates = [];
    for (let i = 6; i >= 0; i -= 1) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        dates.push(date.toISOString().split('T')[0]);
    }
    return dates;
}

function getCurrentWeightValue(profile, progress) {
    const logs = Array.isArray(progress) ? progress : [];
    const latestWeightLog = [...logs].reverse().find((item) => toNumber(item && item.weight, 0) > 0);
    if (latestWeightLog) return toNumber(latestWeightLog.weight, 0);
    return toNumber(profile && profile.weight, 72.5);
}

function mapGoalName(goal) {
    const normalized = String(goal || '').toLowerCase();
    if (normalized === 'lose' || normalized === 'cut') return 'Lean Cut';
    if (normalized === 'gain' || normalized === 'bulk' || normalized === 'muscle') return 'Muscle Build';
    return 'Maintain Balance';
}

function inferTargetWeight(profile, currentWeight) {
    const explicitTarget = toNumber(profile && profile.targetWeight, 0);
    if (explicitTarget > 0) return explicitTarget;

    const goal = String(profile && profile.goal || '').toLowerCase();
    if (goal === 'lose' || goal === 'cut') return Math.max(currentWeight - 5, 45);
    if (goal === 'gain' || goal === 'bulk' || goal === 'muscle') return currentWeight + 4;
    return currentWeight;
}

function getDailySeries(dates, meals, workouts, progress) {
    return dates.map((date) => {
        const dayMeals = meals.filter((item) => item.date === date);
        const dayProgress = progress.find((item) => item.date === date && toNumber(item.weight, 0) > 0);
        return {
            date,
            calories: dayMeals.reduce((sum, item) => sum + toNumber(item.calories, 0), 0),
            protein: dayMeals.reduce((sum, item) => sum + toNumber(item.protein, 0), 0),
            workouts: workouts.filter((item) => item.date === date).length,
            weight: dayProgress ? toNumber(dayProgress.weight, 0) : null
        };
    });
}

function renderSparkline(svgId, values, color) {
    const svg = document.getElementById(svgId);
    if (!svg) return;

    const width = 140;
    const height = 42;
    const points = Array.isArray(values) ? values : [];
    const validValues = points.filter((value) => Number.isFinite(value));

    if (!validValues.length) {
        svg.innerHTML = `<line x1="0" y1="${height - 6}" x2="${width}" y2="${height - 6}" stroke="rgba(255,255,255,0.35)" stroke-width="2" />`;
        return;
    }

    const min = Math.min(...validValues);
    const max = Math.max(...validValues);
    const range = max - min || 1;

    const pathPoints = points.map((value, index) => {
        const x = (index / Math.max(points.length - 1, 1)) * width;
        const y = Number.isFinite(value)
            ? height - ((value - min) / range) * (height - 8) - 2
            : height - 6;
        return `${x},${y}`;
    }).join(' ');

    svg.innerHTML = `
        <polyline fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pathPoints}"></polyline>
    `;
}

function setGoalRing(prefix, current, target, suffix = '') {
    const percentage = clamp((current / Math.max(target, 1)) * 100, 0, 100);
    const ring = document.getElementById(`${prefix}GoalRing`);
    const label = document.getElementById(`${prefix}RingLabel`);
    const value = document.getElementById(`${prefix}RingValue`);

    if (ring) {
        const progressCircle = ring.querySelector('.ring-progress');
        if (progressCircle) {
            const circumference = 326.73;
            const offset = circumference - (percentage / 100) * circumference;
            progressCircle.style.strokeDashoffset = String(offset);
        }
    }
    if (label) label.textContent = `${Math.round(percentage)}%`;
    if (value) value.textContent = `${Math.round(current)} / ${Math.round(target)}${suffix}`;
}

function getStdDev(values) {
    if (!values.length) return 0;
    const avg = values.reduce((sum, value) => sum + value, 0) / values.length;
    const variance = values.reduce((sum, value) => sum + ((value - avg) ** 2), 0) / values.length;
    return Math.sqrt(variance);
}

function getCurrentStreak(dates) {
    const active = new Set(dates);
    const today = new Date();
    let streak = 0;
    while (true) {
        const day = new Date(today);
        day.setDate(today.getDate() - streak);
        const key = day.toISOString().split('T')[0];
        if (!active.has(key)) break;
        streak += 1;
    }
    return streak;
}

function updateTodayPerformance(model) {
    const caloriePct = clamp((model.todayCalories / model.calorieTarget) * 100, 0, 140);
    const proteinPct = clamp((model.todayProtein / model.proteinTarget) * 100, 0, 140);
    const waterPct = clamp((model.todayWater / model.waterTarget) * 100, 0, 140);
    const workoutPct = model.workedOutToday ? 100 : 20;

    const score = Math.round((clamp(caloriePct, 0, 100) + clamp(proteinPct, 0, 100) + clamp(waterPct, 0, 100) + workoutPct) / 4);
    setText('todayPerformanceScore', `${score}%`);
    setText('weeklyScore', `${score}%`);

    const items = [
        {
            status: caloriePct >= 90 && caloriePct <= 110 ? 'ok' : (caloriePct < 90 ? 'warn' : 'bad'),
            text: caloriePct >= 90 && caloriePct <= 110 ? 'Calories on track' : (caloriePct < 90 ? 'Calories low' : 'Calories high')
        },
        {
            status: proteinPct >= 90 ? 'ok' : (proteinPct >= 70 ? 'warn' : 'bad'),
            text: proteinPct >= 90 ? 'Protein goal met' : 'Protein low'
        },
        {
            status: model.workedOutToday ? 'ok' : 'warn',
            text: model.workedOutToday ? 'Workout done' : 'Workout pending'
        },
        {
            status: waterPct >= 100 ? 'ok' : (waterPct >= 75 ? 'warn' : 'bad'),
            text: waterPct >= 100 ? 'Water goal met' : 'Water low'
        }
    ];

    const breakdown = document.getElementById('todayScoreBreakdown');
    if (breakdown) {
        breakdown.innerHTML = items.map((item) => {
            const badge = item.status === 'ok' ? 'OK' : (item.status === 'warn' ? 'Low' : 'Fix');
            return `<li><span class="${item.status}">${badge}</span> ${item.text}</li>`;
        }).join('');
    }

    const suggestions = [];
    if (model.todayProtein < model.proteinTarget) {
        suggestions.push(`Add ${Math.round(model.proteinTarget - model.todayProtein)}g protein to hit your target.`);
    }
    if (model.todayWater < model.waterTarget) {
        suggestions.push(`Drink ${Math.round(model.waterTarget - model.todayWater)} more glasses of water.`);
    }
    if (!model.workedOutToday) {
        suggestions.push('Complete a short 20 minute workout session today.');
    }
    if (model.todayCalories < model.calorieTarget * 0.85) {
        suggestions.push('Increase calories with one balanced snack meal.');
    }
    if (!suggestions.length) {
        suggestions.push('Strong day so far. Keep your consistency through evening meals.');
    }

    const list = document.getElementById('smartSuggestionList');
    if (list) {
        list.innerHTML = suggestions.slice(0, 3).map((text) => `<li>${text}</li>`).join('');
    }
}

function getAlignmentMetrics(weekSeries, targets, workoutTarget) {
    const avgProtein = weekSeries.reduce((sum, day) => sum + day.protein, 0) / Math.max(weekSeries.length, 1);
    const avgCalories = weekSeries.reduce((sum, day) => sum + day.calories, 0) / Math.max(weekSeries.length, 1);
    const activeWorkoutDays = weekSeries.filter((day) => day.workouts > 0).length;

    const proteinScore = clamp((avgProtein / Math.max(targets.protein, 1)) * 100, 0, 100);
    const calorieDeviation = Math.abs(avgCalories - targets.calories);
    const calorieScore = clamp(100 - ((calorieDeviation / Math.max(targets.calories, 1)) * 120), 0, 100);
    const workoutScore = clamp((activeWorkoutDays / Math.max(workoutTarget, 1)) * 100, 0, 100);
    const alignment = Math.round((proteinScore + calorieScore + workoutScore) / 3);

    return {
        alignment,
        avgProtein: Math.round(avgProtein),
        calorieDeviation: Math.round(calorieDeviation),
        workoutConsistency: Math.round((activeWorkoutDays / 7) * 100)
    };
}

function renderWeekAlignment() {
    if (!latestWeekModel) return;
    const metrics = getAlignmentMetrics(latestWeekModel.series, latestWeekModel.targets, latestWeekModel.workoutTarget);
    setText('weekAlignmentMessage', `You are ${metrics.alignment}% aligned with your goal.`);
    setText('avgProteinMetric', `Avg Protein: ${metrics.avgProtein}g`);
    setText('calorieDeviationMetric', `Calorie Deviation: ${metrics.calorieDeviation} cal`);
    setText('workoutConsistencyMetric', `Workout Consistency: ${metrics.workoutConsistency}%`);
}

function updateGoalProgress(profile, currentWeight) {
    const targetWeight = inferTargetWeight(profile, currentWeight);
    const goalName = mapGoalName(profile && profile.goal);
    const startWeight = toNumber(profile && profile.startWeight, currentWeight + (targetWeight < currentWeight ? 6 : -4));
    const totalDelta = Math.abs(startWeight - targetWeight) || 1;
    const currentDelta = Math.abs(currentWeight - targetWeight);
    const progress = clamp(((totalDelta - currentDelta) / totalDelta) * 100, 0, 100);

    setText('goalNameLabel', goalName);
    setText('goalTargetWeightLabel', `Target: ${targetWeight.toFixed(1)}kg`);
    setText('goalCurrentWeightLabel', `Current: ${currentWeight.toFixed(1)}kg`);
    setText('goalProgressLabel', `Progress: ${Math.round(progress)}%`);

    const fill = document.getElementById('goalProgressFill');
    if (fill) fill.style.width = `${Math.round(progress)}%`;
}

function updateBehaviorPatterns(data) {
    const list = document.getElementById('behaviorPatternList');
    if (!list) return;

    const activeDates = new Set([
        ...data.meals.map((item) => item.date),
        ...data.workouts.map((item) => item.date),
        ...data.water.map((item) => item.date)
    ]);

    if (activeDates.size < 5) {
        list.innerHTML = '<li>Log at least 5 active days to unlock pattern intelligence.</li>';
        return;
    }

    const patterns = [];
    const mealByDate = new Map();
    data.meals.forEach((meal) => {
        if (!mealByDate.has(meal.date)) mealByDate.set(meal.date, []);
        mealByDate.get(meal.date).push(meal);
    });

    const weekendDates = [...activeDates].filter((dateStr) => {
        const day = new Date(`${dateStr}T00:00:00`).getDay();
        return day === 0 || day === 6;
    });
    const weekdayDates = [...activeDates].filter((dateStr) => {
        const day = new Date(`${dateStr}T00:00:00`).getDay();
        return day >= 1 && day <= 5;
    });

    const avgProteinForDates = (dates) => {
        if (!dates.length) return 0;
        const total = dates.reduce((sum, dateStr) => {
            const meals = mealByDate.get(dateStr) || [];
            return sum + meals.reduce((value, meal) => value + toNumber(meal.protein, 0), 0);
        }, 0);
        return total / dates.length;
    };

    const weekendProtein = avgProteinForDates(weekendDates);
    const weekdayProtein = avgProteinForDates(weekdayDates);
    if (weekendDates.length >= 2 && weekdayDates.length >= 3 && weekendProtein < weekdayProtein * 0.75) {
        patterns.push('Your protein intake tends to drop on weekends.');
    }

    const mondayDates = [...activeDates].filter((dateStr) => new Date(`${dateStr}T00:00:00`).getDay() === 1);
    if (mondayDates.length >= 2) {
        const mondayWorkoutRate = mondayDates.filter((dateStr) => data.workouts.some((workout) => workout.date === dateStr)).length / mondayDates.length;
        if (mondayWorkoutRate < 0.5) {
            patterns.push('You skip gym more often on Mondays.');
        }
    }

    const weekendWater = weekendDates.reduce((sum, dateStr) => sum + data.water.filter((item) => item.date === dateStr).reduce((x, item) => x + toNumber(item.glasses, 0), 0), 0) / Math.max(weekendDates.length, 1);
    const weekdayWater = weekdayDates.reduce((sum, dateStr) => sum + data.water.filter((item) => item.date === dateStr).reduce((x, item) => x + toNumber(item.glasses, 0), 0), 0) / Math.max(weekdayDates.length, 1);
    if (weekendDates.length >= 2 && weekdayWater > 0 && weekendWater < weekdayWater * 0.8) {
        patterns.push('Hydration is lower on weekends than weekdays.');
    }

    if (!patterns.length) {
        patterns.push('Your routine is stable. Keep repeating this consistency pattern.');
    }
    list.innerHTML = patterns.slice(0, 3).map((item) => `<li>${item}</li>`).join('');

    const streak = getCurrentStreak([...activeDates]);
    setText('consistencyNudge', streak > 0
        ? `You are ${streak} day${streak > 1 ? 's' : ''} consistent. Keep going.`
        : 'Log today to start your consistency streak.');
}

function updateGreeting(profile) {
    const userName = String(localStorage.getItem('userName') || profile.fullName || '').trim().split(' ')[0];
    const hour = new Date().getHours();
    const dayPart = hour < 12 ? 'Good morning' : (hour < 18 ? 'Good afternoon' : 'Good evening');
    setText('dashboardGreeting', userName ? `${dayPart}, ${userName}` : dayPart);
}

function updateTrendCards(weekSeries) {
    const weightValues = weekSeries.map((day) => day.weight);
    const calorieValues = weekSeries.map((day) => day.calories);
    const workoutValues = weekSeries.map((day) => day.workouts > 0 ? 1 : 0);

    renderSparkline('weightTrendSparkline', weightValues, '#34d399');
    renderSparkline('calorieTrendSparkline', calorieValues, '#fbbf24');
    renderSparkline('workoutTrendSparkline', workoutValues, '#38bdf8');

    const validWeights = weightValues.filter((value) => Number.isFinite(value));
    if (validWeights.length >= 2) {
        const change = validWeights[validWeights.length - 1] - validWeights[0];
        const direction = change <= 0 ? 'down' : 'up';
        setText('weightTrendSummary', `${Math.abs(change).toFixed(1)}kg ${direction} this week`);
    } else {
        setText('weightTrendSummary', 'Need 2+ weight logs for trend');
    }

    const calorieStd = getStdDev(calorieValues);
    setText('calorieTrendSummary', `Deviation ${Math.round(calorieStd)} cal`);

    const workoutDays = workoutValues.reduce((sum, value) => sum + value, 0);
    setText('workoutTrendSummary', `${workoutDays} active workout day${workoutDays === 1 ? '' : 's'} in 7 days`);
}

function bindAnalyzeButton() {
    const button = document.getElementById('analyzeWeekBtn');
    if (!button) return;
    button.onclick = renderWeekAlignment;
}

// Dashboard
async function loadDashboard() {
    try {
        const [dashboardData, profileData, intelligenceData] = await Promise.all([
            fetch(`${API_BASE}/dashboard`).then((r) => r.json()).catch(() => ({})),
            fetch(`${API_BASE}/profile`).then((r) => r.json()).catch(() => ({})),
            fetch(`${API_BASE}/dashboard-intelligence`).then((r) => r.json()).catch(() => ({}))
        ]);

        const profile = profileData || {};
        const todayCalories = toNumber(dashboardData.todayCalories, 0);
        const todayProtein = toNumber(dashboardData.todayProtein, 0);
        const todayWater = toNumber(dashboardData.todayWater, 0);
        const weeklyWorkouts = toNumber(dashboardData.weeklyWorkouts, 0);
        const currentWeightValue = toNumber(intelligenceData.goalProgress && intelligenceData.goalProgress.currentWeight, toNumber(dashboardData.currentWeight, 72.5));
        const calorieTarget = toNumber(intelligenceData.rings && intelligenceData.rings.calories && intelligenceData.rings.calories.target, toNumber(dashboardData.macros && dashboardData.macros.targetCalories, 2000));
        const proteinTarget = toNumber(intelligenceData.rings && intelligenceData.rings.protein && intelligenceData.rings.protein.target, toNumber(dashboardData.macros && dashboardData.macros.protein, 100));
        const waterTarget = toNumber(intelligenceData.rings && intelligenceData.rings.water && intelligenceData.rings.water.target, 8);
        const workoutTarget = toNumber(profile.gymFrequency, 4);
        const weekTrends = Array.isArray(intelligenceData.weekly && intelligenceData.weekly.trends) ? intelligenceData.weekly.trends : [];

        setText('todayCalories', todayCalories.toLocaleString());
        setText('todayProtein', `${todayProtein}g`);
        setText('todayWater', `${todayWater}/8`);
        setText('weeklyWorkouts', String(weeklyWorkouts));
        setText('currentWeight', `${currentWeightValue.toFixed(1)}kg`);

        currentWaterIntake = todayWater;
        updateWaterDisplay();

        latestDashboardModel = {
            todayCalories,
            todayProtein,
            todayWater,
            calorieTarget,
            proteinTarget,
            waterTarget,
            workedOutToday: Boolean((intelligenceData.breakdown || []).find((item) => item.key === 'workout' && item.status === 'ok'))
        };

        updateGreeting(profile);
        if (intelligenceData.todayScore !== undefined && Array.isArray(intelligenceData.breakdown)) {
            setText('todayPerformanceScore', `${Math.round(toNumber(intelligenceData.todayScore, 0))}%`);
            setText('weeklyScore', `${Math.round(toNumber(intelligenceData.todayScore, 0))}%`);
            const breakdown = document.getElementById('todayScoreBreakdown');
            if (breakdown) {
                breakdown.innerHTML = intelligenceData.breakdown.map((item) => {
                    const status = ['ok', 'warn', 'bad'].includes(item.status) ? item.status : 'warn';
                    const badge = status === 'ok' ? 'OK' : (status === 'warn' ? 'Low' : 'Fix');
                    return `<li><span class="${status}">${badge}</span> ${String(item.message || '')}</li>`;
                }).join('');
            }
        } else {
            updateTodayPerformance(latestDashboardModel);
        }

        const suggestionList = document.getElementById('smartSuggestionList');
        if (suggestionList && Array.isArray(intelligenceData.smartSuggestions) && intelligenceData.smartSuggestions.length) {
            suggestionList.innerHTML = intelligenceData.smartSuggestions.slice(0, 3).map((text) => `<li>${text}</li>`).join('');
        }

        setGoalRing('calorie', todayCalories, calorieTarget);
        setGoalRing('protein', todayProtein, proteinTarget, 'g');
        setGoalRing('water', todayWater, waterTarget, ' glasses');
        if (intelligenceData.goalProgress) {
            const gp = intelligenceData.goalProgress;
            setText('goalNameLabel', String(gp.goalName || mapGoalName(profile.goal)));
            setText('goalTargetWeightLabel', `Target: ${toNumber(gp.targetWeight, inferTargetWeight(profile, currentWeightValue)).toFixed(1)}kg`);
            setText('goalCurrentWeightLabel', `Current: ${toNumber(gp.currentWeight, currentWeightValue).toFixed(1)}kg`);
            setText('goalProgressLabel', `Progress: ${Math.round(toNumber(gp.progress, 0))}%`);
            const fill = document.getElementById('goalProgressFill');
            if (fill) fill.style.width = `${Math.round(toNumber(gp.progress, 0))}%`;
        } else {
            updateGoalProgress(profile, currentWeightValue);
        }

        const weekSeries = weekTrends.length ? weekTrends : getDailySeries(getLast7Dates(), [], [], []);
        updateTrendCards(weekSeries);

        latestWeekModel = {
            series: weekSeries,
            targets: {
                calories: calorieTarget,
                protein: proteinTarget
            },
            workoutTarget
        };
        bindAnalyzeButton();
        if (intelligenceData.weekly) {
            setText('weekAlignmentMessage', `You are ${Math.round(toNumber(intelligenceData.weekly.alignment, 0))}% aligned with your goal.`);
            setText('avgProteinMetric', `Avg Protein: ${Math.round(toNumber(intelligenceData.weekly.avgProtein, 0))}g`);
            setText('calorieDeviationMetric', `Calorie Deviation: ${Math.round(toNumber(intelligenceData.weekly.calorieDeviation, 0))} cal`);
            setText('workoutConsistencyMetric', `Workout Consistency: ${Math.round(toNumber(intelligenceData.weekly.workoutConsistency, 0))}%`);
        } else {
            renderWeekAlignment();
        }

        const behaviorList = document.getElementById('behaviorPatternList');
        if (behaviorList && Array.isArray(intelligenceData.behaviorPatterns) && intelligenceData.behaviorPatterns.length) {
            behaviorList.innerHTML = intelligenceData.behaviorPatterns.map((item) => `<li>${item}</li>`).join('');
        }
        setText('consistencyNudge', toNumber(intelligenceData.streak, 0) > 0
            ? `You are ${Math.round(toNumber(intelligenceData.streak, 0))} day${Math.round(toNumber(intelligenceData.streak, 0)) > 1 ? 's' : ''} consistent. Keep going.`
            : 'Log today to start your consistency streak.');

        updateProgressRing('calories', todayCalories, calorieTarget);
        updateProgressRing('water', todayWater, waterTarget);

        initializePremiumDashboard();
        loadAIRecommendations();
    } catch (error) {
        console.error('Error loading dashboard:', error);
        initializePremiumDashboard();
    }
}

// AI Recommendations for Dashboard
async function loadAIRecommendations() {
    try {
        const profile = await fetch(`${API_BASE}/profile`, { credentials: 'include' }).then(r => r.json());

        const mealSuggestionNode = document.getElementById('meal-suggestion');
        const workoutSuggestionNode = document.getElementById('workout-suggestion');
        if (!mealSuggestionNode || !workoutSuggestionNode) return;

        // Get meal recommendation
        const mealRecs = aiService.getMealRecommendations(profile, profile.goal, 'breakfast');
        const mealSuggestion = mealRecs[0];
        mealSuggestionNode.textContent =
            mealSuggestion ? `Try ${mealSuggestion.name} (${mealSuggestion.calories} cal)` : 'Complete your profile for personalized suggestions';

        // Get workout suggestion
        const workoutRecs = aiService.getWorkoutSuggestions(profile, null, 'beginner');
        const workoutSuggestion = workoutRecs[0];
        workoutSuggestionNode.textContent =
            workoutSuggestion ? `${workoutSuggestion.type} workout for ${workoutSuggestion.duration} min` : 'Set your fitness level for workout suggestions';
            
    } catch (error) {
        console.error('Error loading AI recommendations:', error);
    }
}

// AI Coach Section
async function loadAICoach() {
    try {
        const [profile, dashboard, intelligence] = await Promise.all([
            fetch(`${API_BASE}/profile`, { credentials: 'include' }).then(r => r.json()),
            fetch(`${API_BASE}/dashboard`).then(r => r.json()),
            fetch(`${API_BASE}/dashboard-intelligence`).then(r => r.json()).catch(() => ({}))
        ]);
        
        // Generate health insights
        const recentData = {
            calories: [dashboard.todayCalories],
            water: [dashboard.todayWater],
            workouts: Array(dashboard.weeklyWorkouts).fill({})
        };
        
        const insights = aiService.generateHealthInsights(profile, recentData);
        const behaviorInsights = Array.isArray(intelligence.behaviorPatterns)
            ? intelligence.behaviorPatterns
                .filter((item) => !/unlock pattern intelligence/i.test(String(item || '')))
                .map((item) => ({
                    title: 'Behavior Pattern',
                    message: item,
                    priority: 'medium'
                }))
            : [];

        displayHealthInsights([...insights, ...behaviorInsights]);
        
        // Load default recommendations
        showRecommendations('meals');
        
    } catch (error) {
        console.error('Error loading AI coach:', error);
    }
}

function displayHealthInsights(insights) {
    const container = document.getElementById('health-insights');
    if (!container) return;
    container.innerHTML = (Array.isArray(insights) ? insights : []).slice(0, 6).map(insight => `
        <div class="insight-item ${insight.priority}">
            <h4>${insight.title}</h4>
            <p>${insight.message}</p>
        </div>
    `).join('');
}

function showRecommendations(type, triggerElement = null) {
    // Update tab active state
    document.querySelectorAll('.rec-tab').forEach(tab => tab.classList.remove('active'));
    if (triggerElement) {
        triggerElement.classList.add('active');
    } else {
        const defaultTab = document.querySelector(`.rec-tab[onclick*="showRecommendations('${type}')"]`);
        if (defaultTab) defaultTab.classList.add('active');
    }
    
    const container = document.getElementById('recommendations-content');
    
    if (type === 'meals') {
        loadMealRecommendations(container);
    } else if (type === 'workouts') {
        loadWorkoutRecommendations(container);
    } else if (type === 'tips') {
        loadHealthTips(container);
    }
}

async function loadMealRecommendations(container) {
    try {
        const profile = await fetch(`${API_BASE}/profile`).then(r => r.json());
        const meals = aiService.getMealRecommendations(profile, profile.goal, 'lunch');
        
        container.innerHTML = meals.map(meal => `
            <div class="recommendation-card">
                <h4>${meal.name}</h4>
                <p>${meal.benefits}</p>
                <div class="nutrition-info">
                    <span>${meal.calories} cal</span>
                    <span>${meal.protein}g protein</span>
                    <span>${meal.carbs}g carbs</span>
                    <span>${meal.fat}g fat</span>
                </div>
            </div>
        `).join('');
    } catch (error) {
        container.innerHTML = '<p>Complete your profile to get personalized meal recommendations.</p>';
    }
}

async function loadWorkoutRecommendations(container) {
    try {
        const profile = await fetch(`${API_BASE}/profile`).then(r => r.json());
        const workouts = aiService.getWorkoutSuggestions(profile, null, 'intermediate');
        
        container.innerHTML = workouts.map(workout => `
            <div class="recommendation-card">
                <h4>${workout.type.charAt(0).toUpperCase() + workout.type.slice(1)} Workout</h4>
                <p>Duration: ${workout.duration} minutes | Estimated burn: ${workout.calories} calories</p>
                <p><strong>Exercises:</strong> ${workout.exercises.join(', ')}</p>
            </div>
        `).join('');
    } catch (error) {
        container.innerHTML = '<p>Set your fitness preferences to get workout recommendations.</p>';
    }
}

function loadHealthTips(container) {
    const tips = [
        {
            title: "Hydration Tip",
            content: "Drink a glass of water before each meal to aid digestion and help control portion sizes."
        },
        {
            title: "Sleep Quality",
            content: "Keep your bedroom cool (60-67F) and dark for optimal sleep quality and recovery."
        },
        {
            title: "Nutrition Timing",
            content: "Eat protein within 30 minutes after strength training to maximize muscle recovery."
        },
        {
            title: "Stress Management",
            content: "Practice deep breathing for 5 minutes daily to reduce cortisol levels and improve overall health."
        }
    ];
    
    container.innerHTML = tips.map(tip => `
        <div class="recommendation-card">
            <h4>${tip.title}</h4>
            <p>${tip.content}</p>
        </div>
    `).join('');
}

// AI Chatbot Functions
function sendMessage(message) {
    document.getElementById('chat-input').value = message;
    sendChatMessage();
}

function handleChatKeyPress(event) {
    if (event.key === 'Enter') {
        sendChatMessage();
    }
}

async function sendChatMessage() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Add user message
    addChatMessage(message, 'user');
    input.value = '';
    
    // Get AI response from backend (Gemini only).
    try {
        const profile = await fetch(`${API_BASE}/profile`, { credentials: 'include' }).then(r => r.json());
        const response = await fetch(`${API_BASE}/chatbot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                message,
                context: {
                    source: 'ai-coach',
                    goal: profile.goal || '',
                    activityLevel: profile.activityLevel || ''
                }
            })
        });

        if (!response.ok) {
            const errPayload = await response.json().catch(() => ({}));
            const serverMsg = String(errPayload.details || errPayload.error || '').trim();
            throw new Error(serverMsg || `chatbot-unavailable-${response.status}`);
        }
        const payload = await response.json();
        const rawBotMessage = String(payload.reply || '').trim();
        let botMessage = rawBotMessage;
        if (/^```|^\s*\{|\b"route"\s*:|\b"suggestions"\s*:/i.test(rawBotMessage)) {
            const match = rawBotMessage.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/i);
            botMessage = match && match[1]
                ? match[1].replace(/\\"/g, '"').trim()
                : '';
        }
        const botSuggestions = Array.isArray(payload.suggestions) ? payload.suggestions : [];
        if (payload.provider) {
            console.log('Chatbot provider:', payload.provider);
        }

        setTimeout(() => {
            addChatMessage(
                botMessage || "I can help with that. Please ask again in a short sentence.",
                'bot',
                botSuggestions
            );
        }, 1000);
    } catch (error) {
        console.error('Chatbot backend failed:', error);
        const errorText = String(error && error.message ? error.message : '').trim();
        setTimeout(() => {
            addChatMessage(
                errorText
                    ? `Gemini error: ${errorText}`
                    : "I'm having trouble connecting to Gemini right now. Please try again.",
                'bot'
            );
        }, 500);
    }
}

function addChatMessage(message, sender, suggestions = []) {
    const messagesContainer = document.getElementById('chat-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `${sender}-message`;

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar';
    const avatarIcon = document.createElement('i');
    avatarIcon.className = sender === 'bot' ? 'fas fa-robot' : 'fas fa-user';
    avatarDiv.appendChild(avatarIcon);

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';

    const textP = document.createElement('p');
    textP.textContent = String(message || '').trim();
    contentDiv.appendChild(textP);

    if (Array.isArray(suggestions) && suggestions.length > 0) {
        const suggestionsWrap = document.createElement('div');
        suggestionsWrap.className = 'message-suggestions';
        suggestions.slice(0, 4).forEach((suggestion) => {
            const label = String(suggestion || '').trim();
            if (!label) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = label;
            btn.addEventListener('click', () => sendMessage(label));
            suggestionsWrap.appendChild(btn);
        });
        if (suggestionsWrap.childElementCount > 0) {
            contentDiv.appendChild(suggestionsWrap);
        }
    }

    messageDiv.appendChild(avatarDiv);
    messageDiv.appendChild(contentDiv);
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function updateProgressRing(type, current, target) {
    const percentage = Math.min((current / target) * 100, 100);
    const ring = document.querySelector(`.${type}-ring`);
    if (ring) {
        ring.style.background = `conic-gradient(#667eea ${percentage * 3.6}deg, #e9ecef ${percentage * 3.6}deg)`;
        ring.querySelector('small').textContent = `${current}/${target}`;
    }
}

// Meals
let allMealsCache = [];
let favoriteFoodsCache = [];
let reusableMealsCache = [];
let allWorkoutsCache = [];

function getDateKey(date = new Date()) {
    return date.toISOString().split('T')[0];
}

function normalizeDate(dateString) {
    if (!dateString) return getDateKey();
    return dateString;
}

function formatMealMacros(meal) {
    return `${toNumber(meal.calories, 0)} cal | P ${toNumber(meal.protein, 0)}g | C ${toNumber(meal.carbs, 0)}g | F ${toNumber(meal.fat, 0)}g`;
}

function emptyCard(message) {
    return `<p style="color: #64748b; text-align: center; padding: 1.2rem;">${message}</p>`;
}

function resetMealForm() {
    const form = document.getElementById('mealForm');
    const editId = document.getElementById('mealEditId');
    const submitBtn = document.getElementById('mealSubmitBtn');
    if (form) form.reset();
    if (editId) editId.value = '';
    if (submitBtn) submitBtn.textContent = 'Add Meal';
}

function resetWorkoutForm() {
    const form = document.getElementById('workoutForm');
    const editId = document.getElementById('workoutEditId');
    const submitBtn = document.getElementById('workoutSubmitBtn');
    if (form) form.reset();
    if (editId) editId.value = '';
    if (submitBtn) submitBtn.textContent = 'Log Workout';
    const volumeField = document.getElementById('workoutVolume');
    if (volumeField) volumeField.value = '';
}

function renderFavoriteFoods() {
    const container = document.getElementById('favoriteFoodsList');
    if (!container) return;
    if (!favoriteFoodsCache.length) {
        container.innerHTML = '<p style="color:#64748b">No favorites yet.</p>';
        return;
    }
    container.innerHTML = favoriteFoodsCache.map((food) => `
        <button class="chip-btn" onclick="filterMealsByFood('${String(food).replace(/'/g, "\\'")}')">${food}</button>
    `).join('');
}

function renderReusableMeals() {
    const container = document.getElementById('reusableMealsList');
    if (!container) return;
    if (!reusableMealsCache.length) {
        container.innerHTML = '<p style="color:#64748b">No reusable meals yet.</p>';
        return;
    }
    container.innerHTML = reusableMealsCache.slice(0, 10).map((meal, index) => `
        <button class="chip-btn" onclick="quickAddReusableMeal(${index})">${meal.name}</button>
    `).join('');
}

function filterMealsByFood(foodName) {
    const history = document.getElementById('mealHistoryList');
    if (!history) return;
    const matches = allMealsCache.filter((meal) => String(meal.name || '').toLowerCase() === String(foodName || '').toLowerCase());
    history.innerHTML = matches.length ? matches.map((meal) => `
        <div class="history-item">
            <strong>${meal.name}</strong>
            <p>${meal.date} | ${formatMealMacros(meal)}</p>
        </div>
    `).join('') : emptyCard('No history found for this food.');
}

async function quickAddReusableMeal(index) {
    const meal = reusableMealsCache[Number(index)];
    if (!meal) return;
    try {
        await fetch(`${API_BASE}/meals`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                type: meal.type || 'snacks',
                name: meal.name,
                calories: meal.calories || 0,
                protein: meal.protein || 0,
                carbs: meal.carbs || 0,
                fat: meal.fat || 0,
                quantity: meal.quantity || '1 serving'
            })
        });
        showNotification(`Added reusable meal: ${meal.name}`);
        loadMeals();
        loadDashboard();
    } catch (error) {
        console.error('Error adding reusable meal:', error);
    }
}

async function toggleFavoriteFood(name) {
    try {
        if (favoriteFoodsCache.includes(name)) {
            await fetch(`${API_BASE}/meals/favorites/${encodeURIComponent(name)}`, { method: 'DELETE' });
        } else {
            await fetch(`${API_BASE}/meals/favorites`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
        }
        const response = await fetch(`${API_BASE}/meals/favorites`);
        favoriteFoodsCache = await response.json();
        renderFavoriteFoods();
    } catch (error) {
        console.error('Error toggling favorite food:', error);
    }
}

async function editMeal(id) {
    const meal = allMealsCache.find((item) => Number(item.id) === Number(id));
    if (!meal) return;
    document.getElementById('mealEditId').value = meal.id;
    document.getElementById('mealType').value = meal.type || 'snacks';
    document.getElementById('foodItem').value = meal.name || '';
    document.getElementById('calories').value = toNumber(meal.calories, 0);
    document.getElementById('mealProtein').value = toNumber(meal.protein, 0);
    document.getElementById('mealCarbs').value = toNumber(meal.carbs, 0);
    document.getElementById('mealFat').value = toNumber(meal.fat, 0);
    document.getElementById('mealFiber').value = toNumber(meal.fiber, 0);
    document.getElementById('quantity').value = meal.quantity || '';
    document.getElementById('mealSubmitBtn').textContent = 'Update Meal';
    showModal('mealModal');
}

async function deleteMeal(id) {
    try {
        await fetch(`${API_BASE}/meals/${id}`, { method: 'DELETE' });
        showNotification('Meal deleted.');
        loadMeals();
        loadDashboard();
    } catch (error) {
        console.error('Error deleting meal:', error);
    }
}

function renderMealHistory(filteredMeals) {
    const historyContainer = document.getElementById('mealHistoryList');
    if (!historyContainer) return;
    if (!filteredMeals.length) {
        historyContainer.innerHTML = emptyCard('Log your first meal to start tracking nutrition history.');
        return;
    }
    historyContainer.innerHTML = filteredMeals
        .slice()
        .reverse()
        .map((meal) => `
            <div class="history-item">
                <div>
                    <strong>${meal.name}</strong>
                    <p>${meal.date} | ${meal.type} | ${formatMealMacros(meal)}</p>
                </div>
                <div class="history-actions">
                    <button class="chip-btn" onclick="editMeal(${meal.id})">Edit</button>
                    <button class="chip-btn danger" onclick="deleteMeal(${meal.id})">Delete</button>
                    <button class="chip-btn" onclick="toggleFavoriteFood('${String(meal.name).replace(/'/g, "\\'")}')">${favoriteFoodsCache.includes(meal.name) ? 'Unfavorite' : 'Favorite'}</button>
                </div>
            </div>
        `).join('');
}

function computeMealSummary(meals) {
    const totals = meals.reduce((acc, meal) => {
        acc.calories += toNumber(meal.calories, 0);
        acc.protein += toNumber(meal.protein, 0);
        acc.carbs += toNumber(meal.carbs, 0);
        acc.fat += toNumber(meal.fat, 0);
        return acc;
    }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
    setText('mealMacroSummary', `Calories: ${Math.round(totals.calories)} | Protein: ${Math.round(totals.protein)}g | Carbs: ${Math.round(totals.carbs)}g | Fat: ${Math.round(totals.fat)}g`);
}

async function loadMeals() {
    try {
        const [mealsResponse, favoritesResponse, reusableResponse] = await Promise.all([
            fetch(`${API_BASE}/meals`),
            fetch(`${API_BASE}/meals/favorites`),
            fetch(`${API_BASE}/meals/reusable`)
        ]);
        allMealsCache = await mealsResponse.json();
        favoriteFoodsCache = await favoritesResponse.json();
        reusableMealsCache = await reusableResponse.json();

        const dateFilter = document.getElementById('mealDateFilter');
        const rangeFilter = document.getElementById('mealHistoryRange');
        const selectedDate = normalizeDate(dateFilter && dateFilter.value ? dateFilter.value : getDateKey());
        const rangeDays = toNumber(rangeFilter && rangeFilter.value, 1);
        if (dateFilter && !dateFilter.value) dateFilter.value = selectedDate;

        const base = new Date(`${selectedDate}T00:00:00`);
        const windowStart = new Date(base);
        windowStart.setDate(base.getDate() - Math.max(rangeDays - 1, 0));

        const filteredMeals = allMealsCache.filter((meal) => {
            const day = new Date(`${meal.date}T00:00:00`);
            return day >= windowStart && day <= base;
        });

        const todayMeals = allMealsCache.filter((meal) => meal.date === selectedDate);
        const categories = ['breakfast', 'lunch', 'dinner', 'snacks'];
        categories.forEach((category) => {
            const container = document.getElementById(`${category}-meals`);
            if (!container) return;
            const categoryMeals = todayMeals.filter((meal) => meal.type === category);
            container.innerHTML = categoryMeals.length
                ? categoryMeals.map((meal) => `
                    <div class="meal-item">
                        <h4>${meal.name}</h4>
                        <p>${formatMealMacros(meal)} | ${meal.quantity || '1 serving'}</p>
                        <div class="history-actions">
                            <button class="chip-btn" onclick="editMeal(${meal.id})">Edit</button>
                            <button class="chip-btn danger" onclick="deleteMeal(${meal.id})">Delete</button>
                        </div>
                    </div>
                `).join('')
                : emptyCard('No meals logged');
        });

        computeMealSummary(todayMeals);
        renderMealHistory(filteredMeals);
        renderFavoriteFoods();
        renderReusableMeals();
    } catch (error) {
        console.error('Error loading meals:', error);
    }
}

document.getElementById('mealForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const editId = document.getElementById('mealEditId').value;
    const meal = {
        type: document.getElementById('mealType').value,
        name: document.getElementById('foodItem').value,
        calories: parseInt(document.getElementById('calories').value, 10) || 0,
        protein: parseInt(document.getElementById('mealProtein').value, 10) || 0,
        carbs: parseInt(document.getElementById('mealCarbs').value, 10) || 0,
        fat: parseInt(document.getElementById('mealFat').value, 10) || 0,
        fiber: parseInt(document.getElementById('mealFiber').value, 10) || 0,
        quantity: document.getElementById('quantity').value
    };

    try {
        await fetch(`${API_BASE}/meals${editId ? `/${editId}` : ''}`, {
            method: editId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(meal)
        });
        if (!editId) {
            await fetch(`${API_BASE}/meals/reusable`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(meal)
            }).catch(() => null);
        }
        closeModal('mealModal');
        resetMealForm();
        loadMeals();
        loadDashboard();
        showNotification(editId ? 'Meal updated successfully!' : 'Meal added successfully!');
    } catch (error) {
        console.error('Error adding meal:', error);
    }
});

// Workouts
function calculateWorkoutVolume() {
    const sets = parseInt(document.getElementById('workoutSets').value, 10) || 0;
    const reps = parseInt(document.getElementById('workoutReps').value, 10) || 0;
    const weight = parseFloat(document.getElementById('workoutWeight').value) || 0;
    const volume = Math.round(sets * reps * weight);
    const volumeField = document.getElementById('workoutVolume');
    if (volumeField) volumeField.value = volume || '';
}

async function editWorkout(id) {
    const workout = allWorkoutsCache.find((item) => Number(item.id) === Number(id));
    if (!workout) return;
    document.getElementById('workoutEditId').value = workout.id;
    document.getElementById('exerciseType').value = workout.type || 'strength';
    document.getElementById('exerciseName').value = workout.name || '';
    document.getElementById('duration').value = toNumber(workout.duration, 0);
    document.getElementById('caloriesBurned').value = toNumber(workout.caloriesBurned, 0);
    document.getElementById('workoutSets').value = toNumber(workout.sets, 0);
    document.getElementById('workoutReps').value = toNumber(workout.reps, 0);
    document.getElementById('workoutWeight').value = toNumber(workout.weight, 0);
    document.getElementById('workoutVolume').value = toNumber(workout.volume, 0);
    document.getElementById('workoutSubmitBtn').textContent = 'Update Workout';
    showModal('workoutModal');
}

async function deleteWorkout(id) {
    try {
        await fetch(`${API_BASE}/workouts/${id}`, { method: 'DELETE' });
        showNotification('Workout deleted.');
        loadWorkouts();
        loadDashboard();
    } catch (error) {
        console.error('Error deleting workout:', error);
    }
}

async function loadWorkouts() {
    try {
        const response = await fetch(`${API_BASE}/workouts`);
        allWorkoutsCache = await response.json();

        const historyContainer = document.getElementById('workout-history');
        const recentWorkouts = allWorkoutsCache.slice().reverse().slice(0, 8);
        historyContainer.innerHTML = recentWorkouts.length
            ? recentWorkouts.map((workout) => `
                <div class="workout-history-item">
                    <div>
                        <h4>${workout.name}</h4>
                        <p>${workout.type} | ${toNumber(workout.duration, 0)} min | ${toNumber(workout.sets, 0)}x${toNumber(workout.reps, 0)} @ ${toNumber(workout.weight, 0)}kg | Vol ${toNumber(workout.volume, 0)}</p>
                    </div>
                    <div class="history-actions">
                        <button class="chip-btn" onclick="editWorkout(${workout.id})">Edit</button>
                        <button class="chip-btn danger" onclick="deleteWorkout(${workout.id})">Delete</button>
                    </div>
                </div>
            `).join('')
            : emptyCard('Log your first workout to start tracking progress.');

        const last7Days = getLast7Dates();
        const weekly = allWorkoutsCache.filter((item) => last7Days.includes(item.date));
        const sessionCount = weekly.length;
        const volumeTotal = weekly.reduce((sum, item) => sum + toNumber(item.volume, 0), 0);
        const caloriesTotal = weekly.reduce((sum, item) => sum + toNumber(item.caloriesBurned, 0), 0);
        setText('workoutWeeklySummary', `Sessions: ${sessionCount} | Volume: ${Math.round(volumeTotal)}kg | Calories: ${Math.round(caloriesTotal)}`);

        const today = getDateKey();
        const todayWorkouts = allWorkoutsCache.filter((item) => item.date === today);
        setText('todayWorkoutState', todayWorkouts.length
            ? `Today: ${todayWorkouts.length} session(s) completed.`
            : 'Log your first workout to start tracking progress.');

        const comparison = document.getElementById('workoutComparison');
        if (comparison) {
            if (recentWorkouts.length < 2) {
                comparison.innerHTML = emptyCard('Log at least two workouts to unlock comparison.');
            } else {
                const latest = recentWorkouts[0];
                const previous = recentWorkouts[1];
                const volDiff = toNumber(latest.volume, 0) - toNumber(previous.volume, 0);
                const durDiff = toNumber(latest.duration, 0) - toNumber(previous.duration, 0);
                comparison.innerHTML = `
                    <div class="history-item">
                        <strong>${latest.name} vs ${previous.name}</strong>
                        <p>Volume: ${toNumber(latest.volume, 0)} vs ${toNumber(previous.volume, 0)} (${volDiff >= 0 ? '+' : ''}${volDiff})</p>
                        <p>Duration: ${toNumber(latest.duration, 0)} vs ${toNumber(previous.duration, 0)} (${durDiff >= 0 ? '+' : ''}${durDiff} min)</p>
                    </div>
                `;
            }
        }
    } catch (error) {
        console.error('Error loading workouts:', error);
    }
}

function startWorkout(type) {
    document.getElementById('exerciseType').value = type;
    showModal('workoutModal');
}

document.getElementById('workoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const editId = document.getElementById('workoutEditId').value;
    const sets = parseInt(document.getElementById('workoutSets').value, 10) || 0;
    const reps = parseInt(document.getElementById('workoutReps').value, 10) || 0;
    const weight = parseFloat(document.getElementById('workoutWeight').value) || 0;
    const volume = sets * reps * weight;
    const workout = {
        type: document.getElementById('exerciseType').value,
        name: document.getElementById('exerciseName').value,
        duration: parseInt(document.getElementById('duration').value, 10) || 0,
        caloriesBurned: parseInt(document.getElementById('caloriesBurned').value, 10) || 0,
        sets,
        reps,
        weight,
        volume
    };

    try {
        await fetch(`${API_BASE}/workouts${editId ? `/${editId}` : ''}`, {
            method: editId ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(workout)
        });

        closeModal('workoutModal');
        resetWorkoutForm();
        loadWorkouts();
        loadDashboard();
        showNotification(editId ? 'Workout updated successfully!' : 'Workout logged successfully!');
    } catch (error) {
        console.error('Error logging workout:', error);
    }
});

// Progress
async function loadProgress() {
    try {
        const response = await fetch(`${API_BASE}/progress`);
        const progress = await response.json();
        
        if (progress.length > 0) {
            const latest = progress[progress.length - 1];
            document.getElementById('chest-measurement').textContent = `${latest.chest || '--'} cm`;
            document.getElementById('waist-measurement').textContent = `${latest.waist || '--'} cm`;
            document.getElementById('hips-measurement').textContent = `${latest.hips || '--'} cm`;
        }
    } catch (error) {
        console.error('Error loading progress:', error);
    }
}

document.getElementById('progressForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const progress = {
        weight: parseFloat(document.getElementById('progressWeight').value) || null,
        chest: parseInt(document.getElementById('chest').value) || null,
        waist: parseInt(document.getElementById('waist').value) || null,
        hips: parseInt(document.getElementById('hips').value) || null
    };
    
    try {
        await fetch(`${API_BASE}/progress`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(progress)
        });
        
        closeModal('progressModal');
        document.getElementById('progressForm').reset();
        loadProgress();
        showNotification('Progress saved successfully!');
    } catch (error) {
        console.error('Error saving progress:', error);
    }
});

// Water Tracking
async function addWater(glasses = 1) {
    try {
        await fetch(`${API_BASE}/water`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ glasses })
        });
        
        currentWaterIntake += glasses;
        updateWaterDisplay();
        showNotification(`Added ${glasses} glass${glasses > 1 ? 'es' : ''} of water!`);
        loadDashboard();
    } catch (error) {
        console.error('Error adding water:', error);
    }
}

function resetWater() {
    currentWaterIntake = 0;
    updateWaterDisplay();
    showNotification('Water intake reset!');
}

function updateWaterDisplay() {
    const percentage = Math.min((currentWaterIntake / 8) * 100, 100);
    
    // Update main water tracker (if exists)
    const waterLevel = document.getElementById('water-level');
    const waterAmount = document.getElementById('water-amount');
    if (waterLevel) waterLevel.style.height = `${percentage}%`;
    if (waterAmount) waterAmount.textContent = `${currentWaterIntake}/8`;
    
    // Update dashboard card
    const todayWater = document.getElementById('todayWater');
    if (todayWater) todayWater.textContent = `${currentWaterIntake}/8`;
    
    // Update mini water bottle in detail panel
    const waterLevelMini = document.querySelector('.water-level-mini');
    const waterAmountMini = document.querySelector('.water-amount-mini');
    if (waterLevelMini) waterLevelMini.style.height = `${percentage}%`;
    if (waterAmountMini) waterAmountMini.textContent = `${currentWaterIntake}/8`;
    
    // Update card status color based on water intake
    const waterCard = document.querySelector('[data-card="water"]');
    if (waterCard) {
        waterCard.classList.remove('status-good', 'status-warning', 'status-danger');
        if (currentWaterIntake >= 8) {
            waterCard.classList.add('status-good');
        } else if (currentWaterIntake >= 5) {
            waterCard.classList.add('status-warning');
        } else {
            waterCard.classList.add('status-danger');
        }
    }
}

// Profile
function getProfileGoalLabel(goal) {
    const normalized = String(goal || '').toLowerCase();
    if (normalized === 'lose') return 'cut';
    if (normalized === 'gain' || normalized === 'muscle') return 'bulk';
    return normalized || 'maintain';
}

function calculateProfileTargets(profile) {
    const weight = toNumber(profile.weight, 0);
    const height = toNumber(profile.height, 0);
    const age = toNumber(profile.age, 0);
    const gender = String(profile.gender || 'male').toLowerCase();
    const activityLevel = String(profile.activityLevel || 'moderate');
    const goal = getProfileGoalLabel(profile.goal);

    if (!weight || !height || !age || !['male', 'female'].includes(gender)) return null;
    const bmr = gender === 'male'
        ? (10 * weight) + (6.25 * height) - (5 * age) + 5
        : (10 * weight) + (6.25 * height) - (5 * age) - 161;
    const multipliers = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725, extra: 1.9 };
    const tdee = bmr * (multipliers[activityLevel] || 1.2);
    const adjustments = { cut: -500, bulk: 300, maintain: 0 };
    const targetCalories = Math.round(tdee + (adjustments[goal] || 0));
    const proteinMultipliers = { cut: 2.2, bulk: 2.0, maintain: 1.8 };
    const targetProtein = Math.round(weight * (proteinMultipliers[goal] || 1.8));
    return { targetCalories, targetProtein };
}

async function loadProfile() {
    try {
        const response = await fetch(`${API_BASE}/profile`);
        const profile = await response.json();
        
        document.getElementById('fullName').value = profile.fullName || '';
        document.getElementById('age').value = profile.age || '';
        document.getElementById('height').value = profile.height || '';
        document.getElementById('weight').value = profile.weight || '';
        document.getElementById('gender').value = profile.gender || 'male';
        document.getElementById('activityLevel').value = profile.activityLevel || 'moderate';
        document.getElementById('goal').value = getProfileGoalLabel(profile.goal || 'maintain');
        document.getElementById('targetWeight').value = profile.targetWeight || '';
        document.getElementById('weeklyTarget').value = profile.weeklyTarget || '';
        document.getElementById('gymFrequency').value = profile.gymFrequency || '';
        document.getElementById('targetCalories').value = profile.targetCalories || '';
        document.getElementById('targetProtein').value = profile.targetProtein || '';

        if (!profile.targetCalories || !profile.targetProtein) {
            const autoTargets = calculateProfileTargets(profile);
            if (autoTargets) {
                if (!profile.targetCalories) document.getElementById('targetCalories').value = autoTargets.targetCalories;
                if (!profile.targetProtein) document.getElementById('targetProtein').value = autoTargets.targetProtein;
            }
        }
    } catch (error) {
        console.error('Error loading profile:', error);
    }
}

document.getElementById('profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const profile = {
        fullName: document.getElementById('fullName').value,
        age: parseInt(document.getElementById('age').value),
        height: parseInt(document.getElementById('height').value),
        weight: parseFloat(document.getElementById('weight').value),
        gender: document.getElementById('gender').value,
        activityLevel: document.getElementById('activityLevel').value,
        goal: document.getElementById('goal').value,
        targetWeight: parseFloat(document.getElementById('targetWeight').value) || null,
        weeklyTarget: parseFloat(document.getElementById('weeklyTarget').value) || null,
        gymFrequency: parseInt(document.getElementById('gymFrequency').value, 10) || 4,
        targetCalories: parseInt(document.getElementById('targetCalories').value, 10) || null,
        targetProtein: parseInt(document.getElementById('targetProtein').value, 10) || null
    };

    const autoTargets = calculateProfileTargets(profile);
    if (autoTargets) {
        if (!profile.targetCalories) profile.targetCalories = autoTargets.targetCalories;
        if (!profile.targetProtein) profile.targetProtein = autoTargets.targetProtein;
    }
    
    try {
        await fetch(`${API_BASE}/profile`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(profile)
        });
        
        showNotification('Profile saved successfully!');
        loadDashboard();
    } catch (error) {
        console.error('Error saving profile:', error);
    }
});

function openTrackerCatalog() {
    const modal = document.getElementById('trackerCatalogModal');
    if (!modal) return;

    modal.classList.add('active');
    document.body.classList.add('tracker-catalog-open');
}

function closeTrackerCatalog() {
    const modal = document.getElementById('trackerCatalogModal');
    if (!modal) return;

    modal.classList.remove('active');
    document.body.classList.remove('tracker-catalog-open');
}

function initializeTrackerRevealAnimation() {
    const trackerCard = document.querySelector('.core-tracker-list-card');
    if (!trackerCard) return;

    const rows = trackerCard.querySelectorAll('.tracker-row-reveal');
    if (!rows.length) return;

    rows.forEach((row, index) => {
        row.style.setProperty('--tracker-index', index.toString());
    });

    const revealObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            trackerCard.classList.add('reveal-ready');
            obs.unobserve(entry.target);
        });
    }, {
        threshold: 0.22,
        rootMargin: '0px 0px -6% 0px'
    });

    revealObserver.observe(trackerCard);
}

function toggleTrackerCompactView() {
    const card = document.querySelector('.core-tracker-list-card');
    const toggle = document.getElementById('trackerViewToggle');
    const strip = document.getElementById('trackerIconStrip');
    if (!card || !toggle || !strip) return;

    if (trackerLabelRevealTimer) {
        clearTimeout(trackerLabelRevealTimer);
        trackerLabelRevealTimer = null;
    }

    const isCompact = card.classList.contains('compact');

    if (!isCompact) {
        card.classList.add('compact');
        toggle.setAttribute('aria-label', 'Expand tracker view');
        strip.classList.add('horizontal');
        strip.classList.remove('show-labels');

        trackerLabelRevealTimer = setTimeout(() => {
            strip.classList.add('show-labels');
        }, 260);
        return;
    }

    toggle.setAttribute('aria-label', 'Collapse tracker view');
    strip.classList.remove('show-labels');

    setTimeout(() => {
        card.classList.remove('compact');
        strip.classList.remove('horizontal');
    }, 320);
}
// Modal Functions
function showModal(modalId) {
    document.getElementById(modalId).style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Notification System
function showNotification(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #667eea, #764ba2);
        color: white;
        padding: 1rem 2rem;
        border-radius: 12px;
        z-index: 3000;
        animation: slideIn 0.3s ease;
        box-shadow: 0 10px 30px rgba(0,0,0,0.2);
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Close modals when clicking outside
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }

    const trackerCatalogModal = document.getElementById('trackerCatalogModal');
    if (event.target === trackerCatalogModal) {
        closeTrackerCatalog();
    }
}

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    const sessionUser = await ensureAuthenticated();
    if (!sessionUser) return;
    setupBackButtonSignout();
    aiService = new AIHealthService();
    await runAppEntryLoader();
    await runPostLoginOffer();
    initializeTrackerRevealAnimation();
    initializeInternalTheme();
    initializeAppScrollProgress();
    initializeTopbarMotion();
    updateNeoRailIndicator();
    window.addEventListener('resize', () => updateNeoRailIndicator());
    const mealDateFilter = document.getElementById('mealDateFilter');
    const mealHistoryRange = document.getElementById('mealHistoryRange');
    if (mealDateFilter) {
        mealDateFilter.value = getDateKey();
        mealDateFilter.addEventListener('change', loadMeals);
    }
    if (mealHistoryRange) {
        mealHistoryRange.addEventListener('change', loadMeals);
    }
    ['workoutSets', 'workoutReps', 'workoutWeight'].forEach((id) => {
        const input = document.getElementById(id);
        if (input) input.addEventListener('input', calculateWorkoutVolume);
    });
    ['weight', 'height', 'age', 'gender', 'activityLevel', 'goal'].forEach((id) => {
        const field = document.getElementById(id);
        if (!field) return;
        field.addEventListener('change', () => {
            const draft = {
                weight: parseFloat(document.getElementById('weight').value) || null,
                height: parseInt(document.getElementById('height').value, 10) || null,
                age: parseInt(document.getElementById('age').value, 10) || null,
                gender: document.getElementById('gender').value,
                activityLevel: document.getElementById('activityLevel').value,
                goal: document.getElementById('goal').value
            };
            const autoTargets = calculateProfileTargets(draft);
            if (!autoTargets) return;
            if (!document.getElementById('targetCalories').value) {
                document.getElementById('targetCalories').value = autoTargets.targetCalories;
            }
            if (!document.getElementById('targetProtein').value) {
                document.getElementById('targetProtein').value = autoTargets.targetProtein;
            }
        });
    });
    loadProfile();
    loadDashboard();
    revealInSection(document.querySelector('.content-section.active'));
});






