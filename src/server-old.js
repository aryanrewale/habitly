const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, '../data/habits.json');
const AUTH_FILE = path.join(__dirname, '../data/auth.json');
const SESSION_COOKIE_NAME = 'habitly_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const PASSWORD_MIN_LENGTH = 8;
const LOGIN_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const LOGIN_MAX_ATTEMPTS = 10;
const N8N_CHATBOT_WEBHOOK_URL = process.env.N8N_CHATBOT_WEBHOOK_URL || 'http://localhost:5678/webhook/habitly-chatbot';
const N8N_CHATBOT_TIMEOUT_MS = Number(process.env.N8N_CHATBOT_TIMEOUT_MS || 20000);
const N8N_CHATBOT_HEADER_NAME = String(process.env.N8N_CHATBOT_HEADER_NAME || '').trim();
const N8N_CHATBOT_HEADER_VALUE = String(process.env.N8N_CHATBOT_HEADER_VALUE || '').trim();

app.use(cors());
app.use(express.json());

const ensureDataFiles = () => {
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, JSON.stringify({
            profile: {},
            meals: [],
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

app.use(express.static('public', { index: false }));

// Auth APIs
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

// Protect non-auth API routes
app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/auth')) return next();
    return requireAuth(req, res, next);
});

// Profile APIs
app.get('/api/profile', (req, res) => {
    res.json(getData().profile);
});

app.post('/api/profile', (req, res) => {
    const data = getData();
    data.profile = { ...data.profile, ...req.body };
    saveData(data);
    res.json(data.profile);
});

// Meals APIs
app.get('/api/meals', (req, res) => {
    const { date } = req.query;
    const meals = getData().meals;
    res.json(date ? meals.filter(m => m.date === date) : meals);
});

app.post('/api/meals', (req, res) => {
    const data = getData();
    const meal = { ...req.body, id: Date.now(), date: new Date().toISOString().split('T')[0] };
    data.meals.push(meal);
    saveData(data);
    res.json(meal);
});

// Workouts APIs
app.get('/api/workouts', (req, res) => {
    res.json(getData().workouts);
});

app.post('/api/workouts', (req, res) => {
    const data = getData();
    const workout = { ...req.body, id: Date.now(), date: new Date().toISOString().split('T')[0] };
    data.workouts.push(workout);
    saveData(data);
    res.json(workout);
});

// Progress APIs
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

// Water tracking
app.post('/api/water', (req, res) => {
    const data = getData();
    const water = { glasses: req.body.glasses, date: new Date().toISOString().split('T')[0], time: new Date().toISOString() };
    data.water.push(water);
    saveData(data);
    res.json(water);
});

// Sleep tracking
app.post('/api/sleep', (req, res) => {
    const data = getData();
    const sleep = { ...req.body, date: new Date().toISOString().split('T')[0] };
    data.sleep.push(sleep);
    saveData(data);
    res.json(sleep);
});

// Dashboard analytics
app.get('/api/dashboard', (req, res) => {
    const data = getData();
    const today = new Date().toISOString().split('T')[0];
    
    const todayMeals = data.meals.filter(m => m.date === today);
    const todayCalories = todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
    
    const todayWater = data.water.filter(w => w.date === today).reduce((sum, w) => sum + w.glasses, 0);
    
    const recentWorkouts = data.workouts.slice(-7);
    const weeklyWorkouts = recentWorkouts.length;
    
    const bmi = data.profile.weight && data.profile.height ? 
        (data.profile.weight / ((data.profile.height / 100) ** 2)).toFixed(1) : 0;

    res.json({
        todayCalories,
        todayWater,
        weeklyWorkouts,
        bmi,
        totalMeals: data.meals.length,
        totalWorkouts: data.workouts.length
    });
});

app.post('/api/chatbot', async (req, res) => {
    const message = String(req.body.message || '').trim();
    if (!message) {
        return res.status(400).json({ error: 'Message is required.' });
    }

    const data = getData();
    const today = new Date().toISOString().split('T')[0];
    const todayMeals = data.meals.filter((m) => m.date === today);
    const todayCalories = todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
    const todayWater = data.water.filter((w) => w.date === today).reduce((sum, w) => sum + (w.glasses || 0), 0);
    const weeklyWorkouts = data.workouts.slice(-7).length;
    const bmi = data.profile.weight && data.profile.height
        ? Number((data.profile.weight / ((data.profile.height / 100) ** 2)).toFixed(1))
        : 0;

    const payload = {
        message,
        user: {
            id: req.auth.user.id,
            firstName: req.auth.user.firstName || '',
            lastName: req.auth.user.lastName || '',
            email: req.auth.user.email || ''
        },
        profile: data.profile || {},
        dashboard: {
            todayCalories,
            todayWater,
            weeklyWorkouts,
            bmi
        },
        context: req.body.context || {},
        timestamp: nowIso(),
        source: 'habitly-web'
    };

    const headers = { 'Content-Type': 'application/json' };
    if (N8N_CHATBOT_HEADER_NAME && N8N_CHATBOT_HEADER_VALUE) {
        headers[N8N_CHATBOT_HEADER_NAME] = N8N_CHATBOT_HEADER_VALUE;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), N8N_CHATBOT_TIMEOUT_MS);

    try {
        const response = await fetch(N8N_CHATBOT_WEBHOOK_URL, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            signal: controller.signal
        });

        if (!response.ok) {
            const errText = await response.text().catch(() => '');
            return res.status(502).json({
                error: 'n8n chatbot webhook failed.',
                details: errText || `HTTP ${response.status}`
            });
        }

        let result;
        try {
            result = await response.json();
        } catch {
            const plain = await response.text().catch(() => '');
            result = { reply: plain };
        }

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

        return res.json({
            reply: reply || "I got your message, but I couldn't generate a response right now.",
            suggestions,
            route,
            actions
        });
    } catch (error) {
        if (error && error.name === 'AbortError') {
            return res.status(504).json({ error: 'n8n chatbot timed out.' });
        }
        return res.status(502).json({ error: 'Unable to reach n8n chatbot.' });
    } finally {
        clearTimeout(timeout);
    }
});

// Serve single app page as default
app.get('/', (req, res) => {
    console.log('Root route accessed');
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Test route
app.get('/test', (req, res) => {
    res.send('<h1>Server is working!</h1>');
});

app.listen(PORT, () => {
    console.log(`Habitly server running on http://localhost:${PORT}`);
    console.log(`App page: http://localhost:${PORT}`);
    console.log(`Test page: http://localhost:${PORT}/test`);
});
