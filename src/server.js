const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const MacroCalculator = require('./engines/macroCalculator');
const DailyAnalyzer = require('./engines/dailyAnalyzer');
const WeeklyAnalyzer = require('./engines/weeklyAnalyzer');
const StatusChecker = require('./engines/statusChecker');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.join(__dirname, '../data');
const DATA_FILE = path.join(DATA_DIR, 'habits.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const SESSION_COOKIE_NAME = 'habitly_sid';
const COOKIE_CONSENT_NAME = 'habitly_consent';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const COOKIE_CONSENT_TTL_MS = 365 * 24 * 60 * 60 * 1000; // 1 year
const PASSWORD_MIN_LENGTH = 8;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

// Google Gemini Configuration
const GEMINI_API_KEY = String(process.env.GOOGLE_GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = process.env.GOOGLE_GEMINI_MODEL || 'gemini-1.5-flash';
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 15000;
const GEMINI_MODELS_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
let cachedGeminiModels = { expiresAt: 0, names: [] };

app.use(cors());
app.use(express.json());

const ensureDataFiles = () => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, JSON.stringify({
            profile: {},
            meals: [],
            favoriteFoods: [],
            reusableMeals: [],
            workouts: [],
            progress: [],
            goals: {},
            water: [],
            sleep: []
        }, null, 2));
    }
    if (!fs.existsSync(AUTH_FILE)) {
        fs.writeFileSync(AUTH_FILE, JSON.stringify({
            users: [],
            sessions: []
        }, null, 2));
    }
};

ensureDataFiles();

const safeJsonRead = (filePath, fallback) => {
    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
        return fallback;
    }
};

function getData() {
    const raw = safeJsonRead(DATA_FILE, {});
    return {
        profile: raw.profile || {},
        meals: Array.isArray(raw.meals) ? raw.meals : [],
        favoriteFoods: Array.isArray(raw.favoriteFoods) ? raw.favoriteFoods : [],
        reusableMeals: Array.isArray(raw.reusableMeals) ? raw.reusableMeals : [],
        workouts: Array.isArray(raw.workouts) ? raw.workouts : [],
        progress: Array.isArray(raw.progress) ? raw.progress : [],
        goals: raw.goals || {},
        water: Array.isArray(raw.water) ? raw.water : [],
        sleep: Array.isArray(raw.sleep) ? raw.sleep : []
    };
}

function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getAuthData() {
    const raw = safeJsonRead(AUTH_FILE, {});
    return {
        users: Array.isArray(raw.users) ? raw.users : [],
        sessions: Array.isArray(raw.sessions) ? raw.sessions : []
    };
}

function saveAuthData(data) {
    fs.writeFileSync(AUTH_FILE, JSON.stringify(data, null, 2));
}

const parseCookies = (cookieHeader = '') => {
    const cookies = {};
    cookieHeader.split(';').forEach((item) => {
        const trimmed = item.trim();
        if (!trimmed) return;
        const sep = trimmed.indexOf('=');
        if (sep < 0) return;
        const key = trimmed.slice(0, sep).trim();
        const value = trimmed.slice(sep + 1).trim();
        cookies[key] = decodeURIComponent(value);
    });
    return cookies;
};

const serializeCookie = (name, value, options = {}) => {
    const parts = [`${name}=${encodeURIComponent(value)}`];
    if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
    if (options.httpOnly) parts.push('HttpOnly');
    if (options.secure) parts.push('Secure');
    if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
    if (options.path) parts.push(`Path=${options.path}`);
    return parts.join('; ');
};

const nowIso = () => new Date().toISOString();
const makeId = (size = 32) => crypto.randomBytes(size).toString('hex');

const scryptAsync = (password, salt) => new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
        if (err) return reject(err);
        resolve(key);
    });
});

const hashPassword = async (password) => {
    const salt = makeId(16);
    const derived = await scryptAsync(password, salt);
    return `scrypt$${salt}$${derived.toString('hex')}`;
};

const verifyPassword = async (password, encodedHash) => {
    const parts = (encodedHash || '').split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const salt = parts[1];
    const expectedHex = parts[2];
    if (!salt || !expectedHex) return false;
    const derived = await scryptAsync(password, salt);
    const expected = Buffer.from(expectedHex, 'hex');
    if (expected.length !== derived.length) return false;
    return crypto.timingSafeEqual(expected, derived);
};

const toPublicUser = (user) => ({
    id: user.id,
    email: user.email,
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    phone: user.phone || '',
    countryCode: user.countryCode || '',
    authProvider: user.authProvider || 'local',
    createdAt: user.createdAt
});

const loginAttemptStore = new Map();
const getRateKey = (req, email = '') => `${req.ip || 'ip'}:${String(email || '').trim().toLowerCase()}`;

const isRateLimited = (key) => {
    const state = loginAttemptStore.get(key);
    if (!state) return false;
    const now = Date.now();
    if (state.resetAt <= now) {
        loginAttemptStore.delete(key);
        return false;
    }
    return state.count >= LOGIN_MAX_ATTEMPTS;
};

const registerFailedAttempt = (key) => {
    const now = Date.now();
    const current = loginAttemptStore.get(key);
    if (!current || current.resetAt <= now) {
        loginAttemptStore.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
        return;
    }
    current.count += 1;
    loginAttemptStore.set(key, current);
};

const clearAttempts = (key) => {
    loginAttemptStore.delete(key);
};

const pruneExpiredSessions = (authData) => {
    const now = Date.now();
    authData.sessions = authData.sessions.filter((session) => Number(new Date(session.expiresAt)) > now);
};

const createSession = (authData, userId, req) => {
    pruneExpiredSessions(authData);
    const sessionId = makeId(24);
    const createdAt = nowIso();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    authData.sessions.push({
        id: sessionId,
        userId,
        createdAt,
        expiresAt,
        ip: req.ip || '',
        userAgent: req.get('user-agent') || ''
    });
    return sessionId;
};

const setSessionCookie = (res, sessionId) => {
    const isProd = process.env.NODE_ENV === 'production';
    const cookie = serializeCookie(SESSION_COOKIE_NAME, sessionId, {
        maxAge: SESSION_TTL_MS / 1000,
        httpOnly: true,
        secure: isProd,
        sameSite: 'Lax',
        path: '/'
    });
    res.setHeader('Set-Cookie', cookie);
};

const setCookieConsent = (res, consent) => {
    const isProd = process.env.NODE_ENV === 'production';
    const cookie = serializeCookie(COOKIE_CONSENT_NAME, consent, {
        maxAge: COOKIE_CONSENT_TTL_MS / 1000,
        httpOnly: false, // Allow JS access for frontend
        secure: isProd,
        sameSite: 'Lax',
        path: '/'
    });
    res.setHeader('Set-Cookie', cookie);
};

const clearSessionCookie = (res) => {
    const isProd = process.env.NODE_ENV === 'production';
    const cookie = serializeCookie(SESSION_COOKIE_NAME, '', {
        maxAge: 0,
        httpOnly: true,
        secure: isProd,
        sameSite: 'Lax',
        path: '/'
    });
    res.setHeader('Set-Cookie', cookie);
};

const checkCookieConsent = (req) => {
    const cookies = parseCookies(req.headers.cookie || '');
    const consent = cookies[COOKIE_CONSENT_NAME];
    return consent === 'accepted';
};

const getSessionContext = (req) => {
    const cookies = parseCookies(req.headers.cookie || '');
    const sessionId = cookies[SESSION_COOKIE_NAME];
    if (!sessionId) return null;
    const authData = getAuthData();
    pruneExpiredSessions(authData);
    const session = authData.sessions.find((item) => item.id === sessionId);
    if (!session) {
        saveAuthData(authData);
        return null;
    }
    const user = authData.users.find((item) => item.id === session.userId);
    if (!user) return null;
    return { authData, session, user };
};

const requireAuth = (req, res, next) => {
    const context = getSessionContext(req);
    if (!context) return res.status(401).json({ error: 'Unauthorized' });
    req.auth = context;
    next();
};

const toNum = (value, fallback = 0) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
};

const getTodayKey = () => new Date().toISOString().split('T')[0];

const getLast7DayKeys = () => {
    const today = new Date();
    const keys = [];
    for (let i = 6; i >= 0; i -= 1) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        keys.push(date.toISOString().split('T')[0]);
    }
    return keys;
};

const average = (arr) => {
    if (!arr.length) return 0;
    return arr.reduce((sum, value) => sum + value, 0) / arr.length;
};

const stdDev = (arr) => {
    if (!arr.length) return 0;
    const mean = average(arr);
    const variance = arr.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / arr.length;
    return Math.sqrt(variance);
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const makeWeekData = (data, dayKeys) => {
    const weekly = dayKeys.map((date) => {
        const meals = data.meals.filter((item) => item.date === date);
        const workouts = data.workouts.filter((item) => item.date === date);
        const waters = data.water.filter((item) => item.date === date);
        const progressEntries = data.progress.filter((item) => item.date === date);
        const weightEntry = progressEntries.find((item) => toNum(item.weight, 0) > 0);
        return {
            date,
            calories: meals.reduce((sum, item) => sum + toNum(item.calories, 0), 0),
            protein: meals.reduce((sum, item) => sum + toNum(item.protein, 0), 0),
            water: waters.reduce((sum, item) => sum + toNum(item.glasses, 0), 0),
            workouts: workouts.length,
            weight: weightEntry ? toNum(weightEntry.weight, 0) : null
        };
    });
    return weekly;
};

const detectBehaviorPatterns = (data, activeDates) => {
    if (activeDates.length < 5) {
        return ['Log at least 5 active days to unlock pattern intelligence.'];
    }

    const mealByDate = new Map();
    data.meals.forEach((meal) => {
        if (!mealByDate.has(meal.date)) mealByDate.set(meal.date, []);
        mealByDate.get(meal.date).push(meal);
    });

    const weekendDates = activeDates.filter((dateStr) => {
        const day = new Date(`${dateStr}T00:00:00`).getDay();
        return day === 0 || day === 6;
    });
    const weekdayDates = activeDates.filter((dateStr) => {
        const day = new Date(`${dateStr}T00:00:00`).getDay();
        return day >= 1 && day <= 5;
    });

    const avgProteinForDates = (dates) => {
        if (!dates.length) return 0;
        const total = dates.reduce((sum, dateStr) => {
            const meals = mealByDate.get(dateStr) || [];
            return sum + meals.reduce((value, meal) => value + toNum(meal.protein, 0), 0);
        }, 0);
        return total / dates.length;
    };

    const patterns = [];
    const weekendProtein = avgProteinForDates(weekendDates);
    const weekdayProtein = avgProteinForDates(weekdayDates);
    if (weekendDates.length >= 2 && weekdayDates.length >= 3 && weekendProtein < weekdayProtein * 0.75) {
        patterns.push('Your protein intake tends to drop on weekends.');
    }

    const mondayDates = activeDates.filter((dateStr) => new Date(`${dateStr}T00:00:00`).getDay() === 1);
    if (mondayDates.length >= 2) {
        const mondayWorkoutRate = mondayDates
            .filter((dateStr) => data.workouts.some((workout) => workout.date === dateStr))
            .length / mondayDates.length;
        if (mondayWorkoutRate < 0.5) patterns.push('You skip gym more often on Mondays.');
    }

    const avgWater = (dates) => {
        if (!dates.length) return 0;
        const total = dates.reduce((sum, dateStr) => (
            sum + data.water
                .filter((item) => item.date === dateStr)
                .reduce((x, item) => x + toNum(item.glasses, 0), 0)
        ), 0);
        return total / dates.length;
    };
    const weekendWater = avgWater(weekendDates);
    const weekdayWater = avgWater(weekdayDates);
    if (weekendDates.length >= 2 && weekdayWater > 0 && weekendWater < weekdayWater * 0.8) {
        patterns.push('Hydration is lower on weekends than weekdays.');
    }

    return patterns.length ? patterns.slice(0, 3) : ['Your routine is stable. Keep repeating this consistency pattern.'];
};

const computeDashboardIntelligence = (data) => {
    const today = getTodayKey();
    const dayKeys = getLast7DayKeys();
    const todayMeals = data.meals.filter((item) => item.date === today);
    const todayCalories = todayMeals.reduce((sum, item) => sum + toNum(item.calories, 0), 0);
    const todayProtein = todayMeals.reduce((sum, item) => sum + toNum(item.protein, 0), 0);
    const todayWater = data.water
        .filter((item) => item.date === today)
        .reduce((sum, item) => sum + toNum(item.glasses, 0), 0);
    const workedOutToday = data.workouts.some((item) => item.date === today);

    const hasMacroProfile = data.profile.weight && data.profile.height && data.profile.age && data.profile.gender;
    const macros = hasMacroProfile ? MacroCalculator.calculateMacros(data.profile) : null;
    const calorieTarget = toNum(data.profile.targetCalories, toNum(macros && macros.targetCalories, 2000));
    const proteinTarget = toNum(data.profile.targetProtein, toNum(macros && macros.protein, 100));
    const waterTarget = 8;
    const workoutTarget = toNum(data.profile.gymFrequency, 4);

    const caloriePct = clamp((todayCalories / Math.max(calorieTarget, 1)) * 100, 0, 140);
    const proteinPct = clamp((todayProtein / Math.max(proteinTarget, 1)) * 100, 0, 140);
    const waterPct = clamp((todayWater / waterTarget) * 100, 0, 140);
    const workoutPct = workedOutToday ? 100 : 20;
    const todayScore = Math.round((clamp(caloriePct, 0, 100) + clamp(proteinPct, 0, 100) + clamp(waterPct, 0, 100) + workoutPct) / 4);

    const breakdown = [
        {
            key: 'calories',
            status: caloriePct >= 90 && caloriePct <= 110 ? 'ok' : (caloriePct < 90 ? 'warn' : 'bad'),
            message: caloriePct >= 90 && caloriePct <= 110 ? 'Calories on track' : (caloriePct < 90 ? 'Calories low' : 'Calories high')
        },
        {
            key: 'protein',
            status: proteinPct >= 90 ? 'ok' : (proteinPct >= 70 ? 'warn' : 'bad'),
            message: proteinPct >= 90 ? 'Protein goal met' : 'Protein low'
        },
        {
            key: 'workout',
            status: workedOutToday ? 'ok' : 'warn',
            message: workedOutToday ? 'Workout done' : 'Workout pending'
        },
        {
            key: 'water',
            status: waterPct >= 100 ? 'ok' : (waterPct >= 75 ? 'warn' : 'bad'),
            message: waterPct >= 100 ? 'Water goal met' : 'Water low'
        }
    ];

    const smartSuggestions = [];
    if (todayProtein < proteinTarget) smartSuggestions.push(`Add ${Math.round(proteinTarget - todayProtein)}g protein to hit your target.`);
    if (todayWater < waterTarget) smartSuggestions.push(`Drink ${Math.round(waterTarget - todayWater)} more glasses of water.`);
    if (!workedOutToday) smartSuggestions.push('Complete a short 20 minute workout session today.');
    if (todayCalories < calorieTarget * 0.85) smartSuggestions.push('Increase calories with one balanced snack meal.');
    if (!smartSuggestions.length) smartSuggestions.push('Strong day so far. Keep your consistency through evening meals.');

    const weekSeries = makeWeekData(data, dayKeys);
    const avgProtein = Math.round(average(weekSeries.map((day) => day.protein)));
    const avgCalories = average(weekSeries.map((day) => day.calories));
    const calorieDeviation = Math.round(Math.abs(avgCalories - calorieTarget));
    const workoutDays = weekSeries.filter((day) => day.workouts > 0).length;
    const workoutConsistency = Math.round((workoutDays / 7) * 100);
    const proteinScore = clamp((avgProtein / Math.max(proteinTarget, 1)) * 100, 0, 100);
    const calorieScore = clamp(100 - ((calorieDeviation / Math.max(calorieTarget, 1)) * 120), 0, 100);
    const workoutScore = clamp((workoutDays / Math.max(workoutTarget, 1)) * 100, 0, 100);
    const alignment = Math.round((proteinScore + calorieScore + workoutScore) / 3);

    const currentWeightLog = [...data.progress].reverse().find((item) => toNum(item.weight, 0) > 0);
    const currentWeight = toNum(currentWeightLog ? currentWeightLog.weight : data.profile.weight, 72.5);
    const goal = String(data.profile.goal || 'maintain').toLowerCase();
    const goalName = goal === 'lose' || goal === 'cut'
        ? 'Lean Cut'
        : ((goal === 'gain' || goal === 'bulk' || goal === 'muscle') ? 'Muscle Build' : 'Maintain Balance');
    const targetWeight = toNum(data.profile.targetWeight, goalName === 'Lean Cut' ? Math.max(currentWeight - 5, 45) : (goalName === 'Muscle Build' ? currentWeight + 4 : currentWeight));
    const startWeight = toNum(data.profile.startWeight, currentWeight + (targetWeight < currentWeight ? 6 : -4));
    const totalDelta = Math.abs(startWeight - targetWeight) || 1;
    const currentDelta = Math.abs(currentWeight - targetWeight);
    const goalProgress = Math.round(clamp(((totalDelta - currentDelta) / totalDelta) * 100, 0, 100));

    const activeDateSet = new Set([
        ...data.meals.map((item) => item.date),
        ...data.workouts.map((item) => item.date),
        ...data.water.map((item) => item.date)
    ]);
    const activeDates = [...activeDateSet].sort();
    const streak = (() => {
        let count = 0;
        const keySet = new Set(activeDates);
        const now = new Date();
        while (true) {
            const date = new Date(now);
            date.setDate(now.getDate() - count);
            const key = date.toISOString().split('T')[0];
            if (!keySet.has(key)) break;
            count += 1;
        }
        return count;
    })();
    const behaviorPatterns = detectBehaviorPatterns(data, activeDates);

    return {
        today,
        todayScore,
        breakdown,
        smartSuggestions,
        rings: {
            calories: {
                current: todayCalories,
                target: calorieTarget,
                percentage: Math.round(clamp((todayCalories / Math.max(calorieTarget, 1)) * 100, 0, 100))
            },
            protein: {
                current: todayProtein,
                target: proteinTarget,
                percentage: Math.round(clamp((todayProtein / Math.max(proteinTarget, 1)) * 100, 0, 100))
            },
            water: {
                current: todayWater,
                target: waterTarget,
                percentage: Math.round(clamp((todayWater / waterTarget) * 100, 0, 100))
            }
        },
        weekly: {
            alignment,
            avgProtein,
            calorieDeviation,
            workoutConsistency,
            calorieStdDev: Math.round(stdDev(weekSeries.map((day) => day.calories))),
            trends: weekSeries
        },
        goalProgress: {
            goalName,
            targetWeight: Number(targetWeight.toFixed(1)),
            currentWeight: Number(currentWeight.toFixed(1)),
            progress: goalProgress
        },
        behaviorPatterns,
        streak
    };
};

const buildGeminiPrompt = (payload) => {
    const profile = payload.profile || {};
    const dashboard = payload.dashboard || {};
    const context = payload.context || {};
    return [
        'User message:',
        payload.message,
        '',
        'User profile JSON:',
        JSON.stringify(profile),
        '',
        'Dashboard JSON:',
        JSON.stringify(dashboard),
        '',
        'Context JSON:',
        JSON.stringify(context),
        '',
        'STRICT RULES:',
        '1. Maximum 1-2 sentences ONLY (20-30 words total)',
        '2. Be super brief and direct',
        '3. One quick tip or answer',
        '4. Casual friendly tone like texting',
        '5. Use emoji if it fits',
        '6. NO explanations, NO details, NO lists',
        '7. Just the core answer'
    ].join('\n');
};

const normalizeChatbotResult = (result) => {
    const reply = String(
        result.reply
        || result.message
        || result.output
        || result.text
        || (result.data && (result.data.reply || result.data.message))
        || ''
    ).trim();
    const suggestionsRaw = result.suggestions || (result.data && result.data.suggestions) || [];
    const suggestions = Array.isArray(suggestionsRaw)
        ? suggestionsRaw.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 4)
        : [];
    const routeRaw = result.route || (result.data && result.data.route) || '';
    const route = String(routeRaw || '').trim();
    const actionsRaw = result.actions || (result.data && result.data.actions) || [];
    const actions = Array.isArray(actionsRaw)
        ? actionsRaw
            .map((item) => ({
                label: String(item && item.label ? item.label : '').trim(),
                intent: String(item && item.intent ? item.intent : '').trim()
            }))
            .filter((item) => item.label)
            .slice(0, 5)
        : [];
    const looksLikeJsonFragment = /^```|^\s*\{|\b"route"\s*:|\b"suggestions"\s*:/i.test(reply);
    let safeReply = reply;
    if (looksLikeJsonFragment) {
        const recovered = String((reply.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/i) || [])[1] || '')
            .replace(/\\"/g, '"')
            .trim();
        safeReply = recovered || "I can help with that. Please ask your question once more in a short sentence.";
    }
    return {
        reply: safeReply || "I got your message, but I couldn't generate a response right now.",
        suggestions,
        route,
        actions
    };
};

const parseGeminiTextPayload = (text) => {
    const cleaned = String(text || '')
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
    if (!cleaned) return null;
    try {
        return JSON.parse(cleaned);
    } catch {
        // Fallback: extract first balanced JSON object from mixed text.
        const start = cleaned.indexOf('{');
        if (start < 0) return null;
        let depth = 0;
        let inString = false;
        let escape = false;
        for (let i = start; i < cleaned.length; i++) {
            const ch = cleaned[i];
            if (inString) {
                if (escape) {
                    escape = false;
                } else if (ch === '\\') {
                    escape = true;
                } else if (ch === '"') {
                    inString = false;
                }
                continue;
            }
            if (ch === '"') {
                inString = true;
                continue;
            }
            if (ch === '{') depth += 1;
            if (ch === '}') {
                depth -= 1;
                if (depth === 0) {
                    const candidate = cleaned.slice(start, i + 1);
                    try {
                        return JSON.parse(candidate);
                    } catch {
                        return null;
                    }
                }
            }
        }
        return null;
    }
};

const recoverPartialGeminiJson = (text) => {
    const raw = String(text || '');
    if (!raw) return null;

    const replyMatch = raw.match(/"reply"\s*:\s*"((?:\\.|[^"\\])*)"/i);
    const routeMatch = raw.match(/"route"\s*:\s*"(nutrition|workouts|hydration|progress|recovery|general)"/i);

    const suggestionMatches = [...raw.matchAll(/"suggestions"\s*:\s*\[([\s\S]*?)\]/gi)];
    let suggestions = [];
    if (suggestionMatches.length) {
        const last = suggestionMatches[suggestionMatches.length - 1][1] || '';
        suggestions = [...last.matchAll(/"((?:\\.|[^"\\])*)"/g)]
            .map((m) => m[1].replace(/\\"/g, '"').trim())
            .filter(Boolean)
            .slice(0, 4);
    }

    const reply = replyMatch ? replyMatch[1].replace(/\\"/g, '"').trim() : '';
    const route = routeMatch ? routeMatch[1].trim() : 'general';
    if (!reply) return null;

    return {
        route,
        reply,
        suggestions,
        actions: []
    };
};

const extractGeminiErrorMessage = (raw) => {
    const text = String(raw || '').trim();
    if (!text) return '';
    try {
        const parsed = JSON.parse(text);
        return String(parsed && parsed.error && parsed.error.message ? parsed.error.message : text).trim();
    } catch {
        return text;
    }
};

const isQuotaError = (detail) => /quota exceeded|rate limit|429/i.test(String(detail || ''));
const extractRetryAfterSeconds = (detail) => {
    const text = String(detail || '');
    const match = text.match(/Please retry in\s+([0-9.]+)s/i);
    if (!match) return 0;
    const value = Number(match[1]);
    return Number.isFinite(value) && value > 0 ? Math.ceil(value) : 0;
};

const fetchGeminiModelNames = async () => {
    if (!GEMINI_API_KEY) {
        throw new Error('GOOGLE_GEMINI_API_KEY is not configured.');
    }
    if (cachedGeminiModels.expiresAt > Date.now() && cachedGeminiModels.names.length) {
        return cachedGeminiModels.names;
    }
    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(GEMINI_API_KEY)}`
    );
    if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const detail = extractGeminiErrorMessage(errText);
        throw new Error(detail || `Unable to list Gemini models (HTTP ${response.status}).`);
    }
    const body = await response.json();
    const names = Array.isArray(body && body.models)
        ? body.models
            .filter((model) => Array.isArray(model.supportedGenerationMethods)
                && model.supportedGenerationMethods.includes('generateContent'))
            .map((model) => String(model.name || '').trim())
            .filter(Boolean)
            .map((name) => name.replace(/^models\//, ''))
        : [];
    cachedGeminiModels = {
        expiresAt: Date.now() + GEMINI_MODELS_CACHE_TTL_MS,
        names
    };
    return names;
};

const resolveGeminiModel = async () => {
    const available = await fetchGeminiModelNames();
    if (!available.length) {
        throw new Error('No Gemini model with generateContent support is available for this API key.');
    }
    if (available.includes(GEMINI_MODEL)) return GEMINI_MODEL;
    const preferred = ['gemini-2.0-flash-lite', 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'];
    return preferred.find((name) => available.includes(name)) || available[0];
};

const getGeminiResponse = async (payload) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
    try {
        const callGemini = async (modelName) => {
            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        systemInstruction: {
                            parts: [{
                                text: 'You are Habitly AI Coach. Sound human, thoughtful, and helpful. Give actionable guidance with empathy and clarity.'
                            }]
                        },
                        contents: [{
                            role: 'user',
                            parts: [{ text: buildGeminiPrompt(payload) }]
                        }],
                        generationConfig: {
                            temperature: 0.9,
                            topP: 0.95,
                            maxOutputTokens: 500
                        }
                    }),
                    signal: controller.signal
                }
            );
            if (!response.ok) {
                const errText = await response.text().catch(() => '');
                const detail = extractGeminiErrorMessage(errText) || `Gemini HTTP ${response.status}`;
                const error = new Error(detail);
                error.modelName = modelName;
                throw error;
            }
            const body = await response.json();
            const text = String(
                body
                && body.candidates
                && body.candidates[0]
                && body.candidates[0].content
                && Array.isArray(body.candidates[0].content.parts)
                ? body.candidates[0].content.parts.map((part) => String(part && part.text ? part.text : '')).join('\n')
                : ''
            ).trim();
            return { text, modelName };
        };

        const primaryModel = await resolveGeminiModel();
        let text = '';
        let resolvedModel = primaryModel;
        try {
            const primary = await callGemini(primaryModel);
            text = primary.text;
        } catch (error) {
            if (!isQuotaError(error.message)) throw error;
            const alternatives = (await fetchGeminiModelNames()).filter((name) => name !== primaryModel);
            if (!alternatives.length) throw error;
            const secondaryModel = alternatives[0];
            const secondary = await callGemini(secondaryModel);
            text = secondary.text;
            resolvedModel = secondaryModel;
        }
        // Return clean response
        return {
            reply: text || "I'm here to help! Ask me about your nutrition, workouts, or progress.",
            suggestions: ['Track meals', 'Log workout', 'View progress', 'Get tips'],
            provider: 'gemini',
            model: resolvedModel
        };
    } finally {
        clearTimeout(timeout);
    }
};

app.use(express.static('public', { index: false }));

app.post('/api/auth/signup', async (req, res) => {
    try {
        const firstName = String(req.body.firstName || '').trim();
        const lastName = String(req.body.lastName || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const phone = String(req.body.phone || '').trim();
        const countryCode = String(req.body.countryCode || '').trim();
        if (!firstName || !email || !password) {
            return res.status(400).json({ error: 'First name, email, and password are required.' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }
        if (password.length < PASSWORD_MIN_LENGTH) {
            return res.status(400).json({ error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` });
        }
        const authData = getAuthData();
        const existing = authData.users.find((user) => user.email === email);
        if (existing) {
            return res.status(409).json({ error: 'Email is already registered. Please sign in.' });
        }
        const passwordHash = await hashPassword(password);
        const user = {
            id: makeId(12),
            email,
            firstName,
            lastName,
            phone,
            countryCode,
            passwordHash,
            authProvider: 'local',
            createdAt: nowIso(),
            updatedAt: nowIso()
        };
        authData.users.push(user);
        const sessionId = createSession(authData, user.id, req);
        saveAuthData(authData);
        setSessionCookie(res, sessionId);
        return res.status(201).json({ user: toPublicUser(user) });
    } catch (error) {
        return res.status(500).json({ error: 'Unable to create account right now.' });
    }
});

app.post('/api/auth/signin', async (req, res) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');
        const rateKey = getRateKey(req, email);
        if (isRateLimited(rateKey)) {
            return res.status(429).json({ error: 'Too many attempts. Please try again in a few minutes.' });
        }
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }
        const authData = getAuthData();
        const user = authData.users.find((item) => item.email === email);
        if (!user || !user.passwordHash) {
            registerFailedAttempt(rateKey);
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        const validPassword = await verifyPassword(password, user.passwordHash);
        if (!validPassword) {
            registerFailedAttempt(rateKey);
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        clearAttempts(rateKey);
        const sessionId = createSession(authData, user.id, req);
        saveAuthData(authData);
        setSessionCookie(res, sessionId);
        return res.json({ user: toPublicUser(user) });
    } catch {
        return res.status(500).json({ error: 'Unable to sign in right now.' });
    }
});

app.post('/api/auth/oauth', (req, res) => {
    const provider = String(req.body.provider || '').trim().toLowerCase();
    const email = String(req.body.email || '').trim().toLowerCase();
    const fullName = String(req.body.name || '').trim();
    const providerUserId = String(req.body.providerUserId || '').trim();
    if (!['google', 'apple'].includes(provider)) {
        return res.status(400).json({ error: 'Unsupported provider.' });
    }
    if (!email) {
        return res.status(400).json({ error: 'Email is required from OAuth provider.' });
    }
    const authData = getAuthData();
    let user = authData.users.find((item) => item.email === email);
    if (!user) {
        const [firstName, ...rest] = fullName.split(/\s+/).filter(Boolean);
        user = {
            id: makeId(12),
            email,
            firstName: firstName || provider,
            lastName: rest.join(' '),
            phone: '',
            countryCode: '',
            passwordHash: '',
            authProvider: provider,
            oauthProviders: {
                [provider]: {
                    providerUserId,
                    linkedAt: nowIso()
                }
            },
            createdAt: nowIso(),
            updatedAt: nowIso()
        };
        authData.users.push(user);
    } else {
        user.oauthProviders = user.oauthProviders || {};
        user.oauthProviders[provider] = {
            providerUserId,
            linkedAt: nowIso()
        };
        user.updatedAt = nowIso();
    }
    const sessionId = createSession(authData, user.id, req);
    saveAuthData(authData);
    setSessionCookie(res, sessionId);
    return res.json({ user: toPublicUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: toPublicUser(req.auth.user) });
});

app.post('/api/auth/logout', (req, res) => {
    const cookies = parseCookies(req.headers.cookie || '');
    const sessionId = cookies[SESSION_COOKIE_NAME];
    if (sessionId) {
        const authData = getAuthData();
        authData.sessions = authData.sessions.filter((session) => session.id !== sessionId);
        saveAuthData(authData);
    }
    clearSessionCookie(res);
    return res.status(204).send();
});

// Cookie Consent Endpoints
app.post('/api/cookies/consent', (req, res) => {
    const consent = String(req.body.consent || '').trim();
    if (!['accepted', 'declined'].includes(consent)) {
        return res.status(400).json({ error: 'Invalid consent value. Must be "accepted" or "declined".' });
    }
    setCookieConsent(res, consent);
    return res.json({ 
        message: `Cookie consent ${consent}`,
        consent,
        timestamp: new Date().toISOString()
    });
});

app.get('/api/cookies/status', (req, res) => {
    const cookies = parseCookies(req.headers.cookie || '');
    const consent = cookies[COOKIE_CONSENT_NAME];
    return res.json({
        hasConsent: !!consent,
        consent: consent || null,
        cookiesEnabled: checkCookieConsent(req)
    });
});

app.use('/api', (req, res, next) => {
    if (req.path === '/chatbot') return next();
    if (req.path.startsWith('/auth')) return next();
    return requireAuth(req, res, next);
});

app.get('/api/profile', (req, res) => {
    res.json(getData().profile);
});

app.post('/api/profile', (req, res) => {
    const data = getData();
    const nextProfile = { ...data.profile, ...req.body };
    const goalMap = {
        lose: 'cut',
        gain: 'bulk',
        muscle: 'bulk',
        maintain: 'maintain',
        cut: 'cut',
        bulk: 'bulk'
    };
    const normalizedGoal = goalMap[String(nextProfile.goal || '').toLowerCase()] || 'maintain';
    const normalizedProfile = {
        ...nextProfile,
        goal: normalizedGoal
    };
    const canAutoCalc = toNum(normalizedProfile.weight, 0) > 0
        && toNum(normalizedProfile.height, 0) > 0
        && toNum(normalizedProfile.age, 0) > 0
        && ['male', 'female'].includes(String(normalizedProfile.gender || '').toLowerCase());
    if (canAutoCalc) {
        const macros = MacroCalculator.calculateMacros({
            weight: toNum(normalizedProfile.weight, 0),
            height: toNum(normalizedProfile.height, 0),
            age: toNum(normalizedProfile.age, 0),
            gender: String(normalizedProfile.gender || '').toLowerCase(),
            activityLevel: normalizedProfile.activityLevel || 'moderate',
            goal: normalizedGoal
        });
        if (!toNum(normalizedProfile.targetCalories, 0)) normalizedProfile.targetCalories = macros.targetCalories;
        if (!toNum(normalizedProfile.targetProtein, 0)) normalizedProfile.targetProtein = macros.protein;
    }

    data.profile = normalizedProfile;
    saveData(data);
    res.json(data.profile);
});

app.get('/api/meals', (req, res) => {
    const { date } = req.query;
    const meals = getData().meals;
    res.json(date ? meals.filter(m => m.date === date) : meals);
});

app.post('/api/meals', (req, res) => {
    const data = getData();
    const meal = {
        ...req.body,
        id: Date.now(),
        date: req.body.date || new Date().toISOString().split('T')[0],
        calories: toNum(req.body.calories, 0),
        protein: toNum(req.body.protein, 0),
        carbs: toNum(req.body.carbs, 0),
        fat: toNum(req.body.fat, 0),
        fiber: toNum(req.body.fiber, 0)
    };
    data.meals.push(meal);
    saveData(data);
    res.json(meal);
});

app.put('/api/meals/:id', (req, res) => {
    const data = getData();
    const mealId = Number(req.params.id);
    const index = data.meals.findIndex((meal) => Number(meal.id) === mealId);
    if (index < 0) return res.status(404).json({ error: 'Meal not found' });
    const current = data.meals[index];
    data.meals[index] = {
        ...current,
        ...req.body,
        calories: toNum(req.body.calories, toNum(current.calories, 0)),
        protein: toNum(req.body.protein, toNum(current.protein, 0)),
        carbs: toNum(req.body.carbs, toNum(current.carbs, 0)),
        fat: toNum(req.body.fat, toNum(current.fat, 0)),
        fiber: toNum(req.body.fiber, toNum(current.fiber, 0))
    };
    saveData(data);
    res.json(data.meals[index]);
});

app.delete('/api/meals/:id', (req, res) => {
    const data = getData();
    const mealId = Number(req.params.id);
    const before = data.meals.length;
    data.meals = data.meals.filter((meal) => Number(meal.id) !== mealId);
    if (before === data.meals.length) return res.status(404).json({ error: 'Meal not found' });
    saveData(data);
    res.status(204).send();
});

app.get('/api/meals/favorites', (req, res) => {
    const data = getData();
    res.json(data.favoriteFoods);
});

app.post('/api/meals/favorites', (req, res) => {
    const data = getData();
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Food name is required' });
    if (!data.favoriteFoods.includes(name)) data.favoriteFoods.push(name);
    saveData(data);
    res.json(data.favoriteFoods);
});

app.delete('/api/meals/favorites/:name', (req, res) => {
    const data = getData();
    const name = String(req.params.name || '').trim();
    data.favoriteFoods = data.favoriteFoods.filter((item) => item !== name);
    saveData(data);
    res.status(204).send();
});

app.get('/api/meals/reusable', (req, res) => {
    const data = getData();
    const computed = {};
    data.meals.forEach((meal) => {
        const key = String(meal.name || '').trim().toLowerCase();
        if (!key) return;
        if (!computed[key]) {
            computed[key] = {
                name: meal.name,
                type: meal.type || 'snacks',
                calories: toNum(meal.calories, 0),
                protein: toNum(meal.protein, 0),
                carbs: toNum(meal.carbs, 0),
                fat: toNum(meal.fat, 0),
                uses: 0
            };
        }
        computed[key].uses += 1;
    });
    const reusable = [
        ...data.reusableMeals,
        ...Object.values(computed)
            .filter((item) => item.uses >= 2)
            .sort((a, b) => b.uses - a.uses)
            .slice(0, 8)
    ];
    res.json(reusable.slice(0, 12));
});

app.post('/api/meals/reusable', (req, res) => {
    const data = getData();
    const meal = req.body || {};
    const normalized = {
        id: Date.now(),
        name: String(meal.name || '').trim(),
        type: String(meal.type || 'snacks').trim(),
        calories: toNum(meal.calories, 0),
        protein: toNum(meal.protein, 0),
        carbs: toNum(meal.carbs, 0),
        fat: toNum(meal.fat, 0)
    };
    if (!normalized.name) return res.status(400).json({ error: 'Meal name is required' });
    data.reusableMeals.push(normalized);
    saveData(data);
    res.status(201).json(normalized);
});

app.get('/api/workouts', (req, res) => {
    res.json(getData().workouts);
});

app.post('/api/workouts', (req, res) => {
    const data = getData();
    const workout = {
        ...req.body,
        id: Date.now(),
        date: req.body.date || new Date().toISOString().split('T')[0],
        duration: toNum(req.body.duration, 0),
        caloriesBurned: toNum(req.body.caloriesBurned, 0),
        sets: toNum(req.body.sets, 0),
        reps: toNum(req.body.reps, 0),
        weight: toNum(req.body.weight, 0),
        volume: toNum(req.body.volume, 0)
    };
    data.workouts.push(workout);
    saveData(data);
    res.json(workout);
});

app.put('/api/workouts/:id', (req, res) => {
    const data = getData();
    const workoutId = Number(req.params.id);
    const index = data.workouts.findIndex((item) => Number(item.id) === workoutId);
    if (index < 0) return res.status(404).json({ error: 'Workout not found' });
    const current = data.workouts[index];
    data.workouts[index] = {
        ...current,
        ...req.body,
        duration: toNum(req.body.duration, toNum(current.duration, 0)),
        caloriesBurned: toNum(req.body.caloriesBurned, toNum(current.caloriesBurned, 0)),
        sets: toNum(req.body.sets, toNum(current.sets, 0)),
        reps: toNum(req.body.reps, toNum(current.reps, 0)),
        weight: toNum(req.body.weight, toNum(current.weight, 0)),
        volume: toNum(req.body.volume, toNum(current.volume, 0))
    };
    saveData(data);
    res.json(data.workouts[index]);
});

app.delete('/api/workouts/:id', (req, res) => {
    const data = getData();
    const workoutId = Number(req.params.id);
    const before = data.workouts.length;
    data.workouts = data.workouts.filter((item) => Number(item.id) !== workoutId);
    if (before === data.workouts.length) return res.status(404).json({ error: 'Workout not found' });
    saveData(data);
    res.status(204).send();
});

app.get('/api/progress', (req, res) => {
    res.json(getData().progress);
});

app.post('/api/progress', (req, res) => {
    const data = getData();
    const progress = { ...req.body, id: Date.now(), date: new Date().toISOString().split('T')[0] };
    data.progress.push(progress);
    saveData(data);
    res.json(progress);
});

app.post('/api/water', (req, res) => {
    const data = getData();
    const water = { glasses: req.body.glasses, date: new Date().toISOString().split('T')[0], time: new Date().toISOString() };
    data.water.push(water);
    saveData(data);
    res.json(water);
});

app.get('/api/water', (req, res) => {
    res.json(getData().water);
});

app.post('/api/sleep', (req, res) => {
    const data = getData();
    const sleep = { ...req.body, date: new Date().toISOString().split('T')[0] };
    data.sleep.push(sleep);
    saveData(data);
    res.json(sleep);
});

app.get('/api/dashboard', (req, res) => {
    const data = getData();
    const intelligence = computeDashboardIntelligence(data);
    const today = new Date().toISOString().split('T')[0];
    const todayMeals = data.meals.filter(m => m.date === today);
    const todayCalories = todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
    const todayProtein = todayMeals.reduce((sum, m) => sum + (m.protein || 0), 0);
    const todayFiber = todayMeals.reduce((sum, m) => sum + (m.fiber || 0), 0);
    const todayWater = data.water.filter(w => w.date === today).reduce((sum, w) => sum + w.glasses, 0);
    const todayWorkouts = data.workouts.filter(w => w.date === today).length;
    const recentWorkouts = data.workouts.slice(-7);
    const weeklyWorkouts = recentWorkouts.length;
    const bmi = data.profile.weight && data.profile.height ? 
        (data.profile.weight / ((data.profile.height / 100) ** 2)).toFixed(1) : 0;
    const latestProgress = data.progress.length > 0 ? data.progress[data.progress.length - 1] : null;
    const currentWeight = latestProgress && latestProgress.weight ? latestProgress.weight : (data.profile.weight || 0);
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        last7Days.push(date.toISOString().split('T')[0]);
    }
    const weeklyCalories = last7Days.map(date => {
        const dayMeals = data.meals.filter(m => m.date === date);
        return dayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
    });
    const weeklyProtein = last7Days.map(date => {
        const dayMeals = data.meals.filter(m => m.date === date);
        return dayMeals.reduce((sum, m) => sum + (m.protein || 0), 0);
    });
    const weeklyAvgCalories = weeklyCalories.reduce((sum, cal) => sum + cal, 0) / 7;
    const weeklyAvgProtein = weeklyProtein.reduce((sum, pro) => sum + pro, 0) / 7;
    let macros = null;
    let dailyAnalysis = null;
    if (data.profile.weight && data.profile.height && data.profile.age && data.profile.gender) {
        macros = MacroCalculator.calculateMacros(data.profile);
        dailyAnalysis = DailyAnalyzer.analyzeDailyIntake(
            { calories: todayCalories, protein: todayProtein, fiber: todayFiber, water: todayWater },
            macros
        );
    }
    res.json({
        todayCalories,
        todayProtein,
        todayWater,
        todayWorkouts,
        weeklyWorkouts,
        weeklyAvgCalories,
        weeklyAvgProtein,
        weeklyWeightChange: 0,
        currentWeight,
        weeklyScore: intelligence.todayScore,
        bmi,
        macros,
        dailyAnalysis,
        totalMeals: data.meals.length,
        totalWorkouts: data.workouts.length
    });
});

app.get('/api/dashboard-intelligence', (req, res) => {
    const data = getData();
    res.json(computeDashboardIntelligence(data));
});

app.get('/api/weekly-report', (req, res) => {
    const data = getData();
    const today = new Date();
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        last7Days.push(date.toISOString().split('T')[0]);
    }
    const weekData = { calories: [], protein: [], workouts: [], weights: [] };
    last7Days.forEach(date => {
        const dayMeals = data.meals.filter(m => m.date === date);
        weekData.calories.push(dayMeals.reduce((sum, m) => sum + (m.calories || 0), 0));
        weekData.protein.push(dayMeals.reduce((sum, m) => sum + (m.protein || 0), 0));
        weekData.workouts.push(...data.workouts.filter(w => w.date === date));
        const dayProgress = data.progress.filter(p => p.date === date);
        if (dayProgress.length > 0 && dayProgress[0].weight) weekData.weights.push(dayProgress[0].weight);
    });
    let report = null;
    if (data.profile.weight && data.profile.height && data.profile.age && data.profile.gender) {
        const macros = MacroCalculator.calculateMacros(data.profile);
        report = WeeklyAnalyzer.analyzeWeeklyProgress(weekData, macros, data.profile);
    }
    res.json(report || { message: 'Complete your profile to get weekly reports' });
});

app.get('/api/status-check', (req, res) => {
    const data = getData();
    const today = new Date();
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        last7Days.push(date.toISOString().split('T')[0]);
    }
    const weekData = { calories: [], protein: [], workouts: [], weights: [] };
    last7Days.forEach(date => {
        const dayMeals = data.meals.filter(m => m.date === date);
        weekData.calories.push(dayMeals.reduce((sum, m) => sum + (m.calories || 0), 0));
        weekData.protein.push(dayMeals.reduce((sum, m) => sum + (m.protein || 0), 0));
        weekData.workouts.push(...data.workouts.filter(w => w.date === date));
        const dayProgress = data.progress.filter(p => p.date === date);
        if (dayProgress.length > 0 && dayProgress[0].weight) weekData.weights.push(dayProgress[0].weight);
    });
    let status = null;
    if (data.profile.weight && data.profile.height && data.profile.age && data.profile.gender) {
        const macros = MacroCalculator.calculateMacros(data.profile);
        status = StatusChecker.checkStatus(weekData, macros, data.profile);
    }
    res.json(status || { message: 'Complete your profile for status check' });
});

app.post('/api/chatbot', async (req, res) => {
    const message = String(req.body.message || '').trim();
    if (!message) return res.status(400).json({ error: 'Message is required.' });
    
    try {
        const data = getData();
        const dashboard = computeDashboardIntelligence(data);
        
        const payload = {
            message,
            profile: data.profile,
            dashboard,
            context: {
                todayMeals: data.meals.filter(m => m.date === getTodayKey()).length,
                todayWorkouts: data.workouts.filter(w => w.date === getTodayKey()).length
            }
        };
        
        console.log('📨 Chatbot request:', message);
        const geminiResponse = await getGeminiResponse(payload);
        console.log('✅ Gemini response:', geminiResponse);
        
        return res.json(geminiResponse);
    } catch (error) {
        console.error('❌ Chatbot error:', error.message);
        
        // Fallback response
        const responses = [
            "I'm here to help with your health journey! What would you like to know?",
            "Great question! Focus on consistent tracking for best results.",
            "Keep up the good work! Small daily improvements lead to big changes.",
            "Remember to stay hydrated and get enough protein throughout the day."
        ];
        
        const randomResponse = responses[Math.floor(Math.random() * responses.length)];
        
        return res.json({
            reply: randomResponse,
            suggestions: ['Track meals', 'Log workout', 'Check progress'],
            provider: 'local',
            fallback: true,
            error: error.message
        });
    }
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/app', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index-app.html'));
});

app.get('/test', (req, res) => {
    res.send('<h1>Server is working!</h1>');
});

app.listen(PORT, () => {
    console.log(`Habitly server running on port ${PORT}`);
    console.log(`Intelligent Health System Active!`);
}).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`Port ${PORT} is busy, trying ${PORT + 1}...`);
        app.listen(PORT + 1, () => {
            console.log(`Habitly server running on port ${PORT + 1}`);
        });
    } else {
        console.error('Server error:', err);
    }
});
