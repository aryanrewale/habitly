(function() {
    const themeStorageKey = 'habitly-theme';
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const prefersDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const updateThemeToggleUi = (isDark) => {
        if (!themeToggleBtn) return;
        const thumbIcon = themeToggleBtn.querySelector('.theme-water-thumb-icon i');
        themeToggleBtn.classList.toggle('is-dark', isDark);
        themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
        if (thumbIcon) {
            thumbIcon.classList.toggle('fa-moon', isDark);
            thumbIcon.classList.toggle('fa-sun', !isDark);
        }
        themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    };

    const applyTheme = (theme) => {
        const normalizedTheme = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', normalizedTheme);
        updateThemeToggleUi(normalizedTheme === 'dark');
    };

    const savedTheme = localStorage.getItem(themeStorageKey);
    const initialTheme = savedTheme || (prefersDarkQuery.matches ? 'dark' : 'light');
    applyTheme(initialTheme);
    const pageParams = new URLSearchParams(window.location.search);
    const requestedAuthMode = pageParams.get('auth');
    const shouldOpenAuthOnLoad = requestedAuthMode === 'signup' || requestedAuthMode === 'signin';
    const shouldSkipIntro = pageParams.get('skipIntro') === '1';

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
            const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
            applyTheme(nextTheme);
            localStorage.setItem(themeStorageKey, nextTheme);
        });
    }

    prefersDarkQuery.addEventListener('change', (event) => {
        if (localStorage.getItem(themeStorageKey)) return;
        applyTheme(event.matches ? 'dark' : 'light');
    });

    // Full-screen intro video at site open, then reveal landing page
    const introOverlay = document.getElementById('introOverlay');
    const introVideo = document.getElementById('introVideo');
    const INTRO_FALLBACK_MS = 5000;

    if (shouldSkipIntro) {
        if (introOverlay) introOverlay.remove();
        document.body.classList.remove('loading');
    } else if (introOverlay && introVideo) {
        let isClosed = false;
        let fallbackTimer = null;

        const showWebsite = () => {
            if (isClosed) return;
            isClosed = true;
            if (fallbackTimer) clearTimeout(fallbackTimer);
            introOverlay.classList.add('hidden');
            document.body.classList.remove('loading');
            document.body.classList.add('intro-reveal');
            setTimeout(() => document.body.classList.remove('intro-reveal'), 620);
            setTimeout(() => introOverlay.remove(), 260);
        };

        introVideo.currentTime = 0;
        const playPromise = introVideo.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => setTimeout(showWebsite, 1200));
        }

        introVideo.addEventListener('ended', showWebsite);
        introVideo.addEventListener('error', showWebsite);
        introVideo.addEventListener('loadedmetadata', () => {
            const durationMs = Number.isFinite(introVideo.duration) ? Math.round(introVideo.duration * 1000) : 0;
            const timeoutMs = durationMs > 0 ? durationMs + 40 : INTRO_FALLBACK_MS;
            fallbackTimer = setTimeout(showWebsite, timeoutMs);
        });
        fallbackTimer = setTimeout(showWebsite, INTRO_FALLBACK_MS);
    } else {
        document.body.classList.remove('loading');
    }

    // Mobile Menu
    const menuBtn = document.getElementById('menuBtn');
    const navLinks = document.getElementById('navLinks');
    
    if (menuBtn) {
        menuBtn.addEventListener('click', () => {
            navLinks.classList.toggle('active');
        });
    }

    // Smooth Scroll
    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            if (href === '#') return;
            e.preventDefault();
            const target = document.querySelector(href);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth' });
                navLinks.classList.remove('active');
            }
        });
    });

    // Navbar Scroll Effect
    window.addEventListener('scroll', () => {
        const navbar = document.querySelector('.navbar');
        if (!navbar) return;
        navbar.style.boxShadow = 'none';
    });

    // Pointer-reactive liquid effect on Login button
    const loginFluidButton = document.getElementById('loginTriggerBtn');
    if (loginFluidButton) {
        const updateFluidButton = (event) => {
            const rect = loginFluidButton.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            const nx = (x / rect.width) - 0.5;
            const ny = (y / rect.height) - 0.5;

            loginFluidButton.style.setProperty('--mx', `${(x / rect.width) * 100}%`);
            loginFluidButton.style.setProperty('--my', `${(y / rect.height) * 100}%`);
            loginFluidButton.style.setProperty('--dx', `${(nx * 2.6).toFixed(2)}px`);
            loginFluidButton.style.setProperty('--dy', `${(ny * 2.2).toFixed(2)}px`);
            loginFluidButton.style.setProperty('--rx', `${(ny * -7.5).toFixed(2)}deg`);
            loginFluidButton.style.setProperty('--ry', `${(nx * 8.5).toFixed(2)}deg`);
            loginFluidButton.style.setProperty('--wave-x', `${(nx * 16).toFixed(2)}px`);
            loginFluidButton.style.setProperty('--wave-y', `${(ny * 12).toFixed(2)}px`);
        };

        loginFluidButton.addEventListener('pointermove', updateFluidButton);
        loginFluidButton.addEventListener('pointerenter', updateFluidButton);
        loginFluidButton.addEventListener('pointerleave', () => {
            loginFluidButton.style.setProperty('--mx', '50%');
            loginFluidButton.style.setProperty('--my', '50%');
            loginFluidButton.style.setProperty('--dx', '0px');
            loginFluidButton.style.setProperty('--dy', '0px');
            loginFluidButton.style.setProperty('--rx', '0deg');
            loginFluidButton.style.setProperty('--ry', '0deg');
            loginFluidButton.style.setProperty('--wave-x', '0px');
            loginFluidButton.style.setProperty('--wave-y', '0px');
        });
    }

    // Login Flow Panel (signup/signin card)
    const loginFlowOverlay = document.getElementById('loginFlowOverlay');
    const loginFlowPanel = document.getElementById('loginFlowPanel');
    const authTabSignup = document.getElementById('authTabSignup');
    const authTabSignin = document.getElementById('authTabSignin');
    const authTabs = document.querySelector('.auth-tabs');
    const authSignupPane = document.getElementById('authSignupPane');
    const authSigninPane = document.getElementById('authSigninPane');
    const authSignupForm = document.getElementById('authSignupForm');
    const authSigninForm = document.getElementById('authSigninForm');
    const authGoogleBtn = document.getElementById('authGoogleBtn');
    const authAppleBtn = document.getElementById('authAppleBtn');
    const loginTriggerBtn = document.getElementById('loginTriggerBtn');
    const GOOGLE_CLIENT_ID = (window.HABITLY_GOOGLE_CLIENT_ID || '').trim();
    const APPLE_CLIENT_ID = (window.HABITLY_APPLE_CLIENT_ID || '').trim();
    const APPLE_REDIRECT_URI = (window.HABITLY_APPLE_REDIRECT_URI || '').trim();
    const AUTH_API_BASE = '/api/auth';
    const watchDemoBtn = document.getElementById('watchDemoBtn');
    const demoModal = document.getElementById('demoModal');
    const demoOverviewVideo = document.getElementById('demoOverviewVideo');

    const setClientUser = (user) => {
        if (!user) return;
        localStorage.setItem('userLoggedIn', 'true');
        localStorage.setItem('userEmail', user.email || '');
        localStorage.setItem('userName', [user.firstName, user.lastName].filter(Boolean).join(' ').trim());
        if (user.phone) localStorage.setItem('userPhone', `${user.countryCode || ''} ${user.phone}`.trim());
    };

    const showAuthError = (message) => {
        alert(message || 'Something went wrong. Please try again.');
    };

    const authFetch = async (endpoint, payload) => {
        const response = await fetch(`${AUTH_API_BASE}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload || {})
        });
        const json = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(json.error || 'Request failed');
        return json;
    };

    const hydrateExistingSession = async () => {
        try {
            const response = await fetch(`${AUTH_API_BASE}/me`, { credentials: 'include' });
            if (!response.ok) return;
            const payload = await response.json();
            if (!payload || !payload.user) return;
            setClientUser(payload.user);
            if (!loginTriggerBtn) return;
            const textNode = loginTriggerBtn.querySelector('span');
            if (textNode) textNode.textContent = 'Dashboard';
            loginTriggerBtn.setAttribute('onclick', "window.location.href='index-app.html'");
        } catch {
            // ignore
        }
    };

    const parseJwtPayload = (token) => {
        try {
            const payload = token.split('.')[1];
            const padded = payload.replace(/-/g, '+').replace(/_/g, '/');
            return JSON.parse(atob(padded));
        } catch {
            return null;
        }
    };

    const onGoogleCredential = async (response) => {
        const payload = parseJwtPayload(response.credential || '');
        if (!payload) return;
        try {
            const { user } = await authFetch('/oauth', {
                provider: 'google',
                email: payload.email,
                name: payload.name,
                providerUserId: payload.sub
            });
            setClientUser(user);
            window.location.href = 'index-app.html';
        } catch (error) {
            showAuthError(error.message);
        }
    };

    const setupGoogleAuth = () => {
        if (!authGoogleBtn) return;

        if (!GOOGLE_CLIENT_ID) {
            authGoogleBtn.addEventListener('click', () => {
                alert('Google Sign-In is not configured. Add your client ID in window.HABITLY_GOOGLE_CLIENT_ID.');
            });
            return;
        }

        const tryInit = () => {
            if (!window.google || !window.google.accounts || !window.google.accounts.id) return false;
            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: onGoogleCredential
            });
            authGoogleBtn.addEventListener('click', () => {
                window.google.accounts.id.prompt();
            });
            return true;
        };

        if (!tryInit()) {
            const initTimer = setInterval(() => {
                if (!tryInit()) return;
                clearInterval(initTimer);
            }, 120);
        }
    };

    const setupAppleAuth = () => {
        if (!authAppleBtn) return;

        if (!APPLE_CLIENT_ID || !APPLE_REDIRECT_URI) {
            authAppleBtn.addEventListener('click', () => {
                alert('Apple Sign-In is not configured. Add HABITLY_APPLE_CLIENT_ID and HABITLY_APPLE_REDIRECT_URI.');
            });
            return;
        }

        const tryAppleInit = () => {
            if (!window.AppleID || !window.AppleID.auth) return false;
            window.AppleID.auth.init({
                clientId: APPLE_CLIENT_ID,
                scope: 'name email',
                redirectURI: APPLE_REDIRECT_URI,
                state: 'habitly-auth',
                usePopup: true
            });

            authAppleBtn.addEventListener('click', async () => {
                try {
                    const response = await window.AppleID.auth.signIn();
                    if (!response) return;
                    const email = response.user?.email || '';
                    const fullName = `${response.user?.name?.firstName || ''} ${response.user?.name?.lastName || ''}`.trim();
                    const providerUserId = response.authorization?.user || '';

                    const { user } = await authFetch('/oauth', {
                        provider: 'apple',
                        email,
                        name: fullName,
                        providerUserId
                    });
                    setClientUser(user);
                    window.location.href = 'index-app.html';
                } catch (err) {
                    if (err && err.message) showAuthError(err.message);
                }
            });
            return true;
        };

        if (!tryAppleInit()) {
            const appleInitTimer = setInterval(() => {
                if (!tryAppleInit()) return;
                clearInterval(appleInitTimer);
            }, 120);
        }
    };

    const setAuthMode = (mode) => {
        const showSignup = mode !== 'signin';
        if (authSignupPane) authSignupPane.classList.toggle('is-active', showSignup);
        if (authSigninPane) authSigninPane.classList.toggle('is-active', !showSignup);
        if (authTabSignup) {
            authTabSignup.classList.toggle('is-active', showSignup);
            authTabSignup.setAttribute('aria-selected', String(showSignup));
        }
        if (authTabSignin) {
            authTabSignin.classList.toggle('is-active', !showSignup);
            authTabSignin.setAttribute('aria-selected', String(!showSignup));
        }
        if (authTabs) {
            authTabs.classList.toggle('is-signin', !showSignup);
        }
    };

    const openLoginFlow = () => {
        if (!loginFlowPanel || !loginFlowOverlay) return;
        loginFlowOverlay.classList.add('active');
        loginFlowPanel.classList.add('active');
        loginFlowOverlay.setAttribute('aria-hidden', 'false');
        setAuthMode('signin');
    };

    const closeLoginFlow = () => {
        if (!loginFlowPanel || !loginFlowOverlay) return;
        loginFlowOverlay.classList.remove('active');
        loginFlowPanel.classList.remove('active');
        loginFlowOverlay.setAttribute('aria-hidden', 'true');
    };

    const clearLandingHintsFromUrl = () => {
        if (!shouldOpenAuthOnLoad && !shouldSkipIntro) return;
        if (!window.history || typeof window.history.replaceState !== 'function') return;
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete('auth');
        nextUrl.searchParams.delete('skipIntro');
        window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
    };

    // Modal Functions
    window.showLoginModal = function(e, trigger) {
        e?.preventDefault();
        closeSignupModal();
        closeLoginFlow();
        requestAnimationFrame(() => openLoginFlow(trigger));
    };

    window.closeLoginModal = function() {
        closeLoginFlow();
        document.getElementById('loginModal').classList.remove('active');
    };

    window.showSignupModal = function(e, trigger) {
        e?.preventDefault();
        closeLoginFlow();
        requestAnimationFrame(() => {
            if (!loginFlowPanel || !loginFlowOverlay) return;
            loginFlowOverlay.classList.add('active');
            loginFlowPanel.classList.add('active');
            loginFlowOverlay.setAttribute('aria-hidden', 'false');
            setAuthMode('signup');
        });
    };

    window.closeSignupModal = function() {
        document.getElementById('signupModal').classList.remove('active');
    };

    window.openDemoModal = function(e) {
        e?.preventDefault();
        if (!demoModal) return;
        demoModal.classList.add('active');
        demoModal.setAttribute('aria-hidden', 'false');
        if (demoOverviewVideo) {
            demoOverviewVideo.currentTime = 0;
            const playPromise = demoOverviewVideo.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(() => {});
            }
        }
    };

    window.closeDemoModal = function() {
        if (!demoModal) return;
        demoModal.classList.remove('active');
        demoModal.setAttribute('aria-hidden', 'true');
        if (demoOverviewVideo) {
            demoOverviewVideo.pause();
            demoOverviewVideo.currentTime = 0;
        }
    };

    // Close modal on outside click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
                if (modal === demoModal && demoOverviewVideo) {
                    demoOverviewVideo.pause();
                    demoOverviewVideo.currentTime = 0;
                }
            }
        });
    });

    if (watchDemoBtn) {
        watchDemoBtn.addEventListener('click', (e) => openDemoModal(e));
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && demoModal?.classList.contains('active')) {
            closeDemoModal();
        }
    });

    if (loginFlowOverlay) {
        loginFlowOverlay.addEventListener('click', (e) => {
            if (e.target !== loginFlowOverlay) return;
            closeLoginFlow();
        });
    }

    if (authTabSignup) authTabSignup.addEventListener('click', () => setAuthMode('signup'));
    if (authTabSignin) authTabSignin.addEventListener('click', () => setAuthMode('signin'));
    setupGoogleAuth();
    setupAppleAuth();
    hydrateExistingSession();
    if (shouldOpenAuthOnLoad) {
        requestAnimationFrame(() => {
            if (!loginFlowPanel || !loginFlowOverlay) return;
            loginFlowOverlay.classList.add('active');
            loginFlowPanel.classList.add('active');
            loginFlowOverlay.setAttribute('aria-hidden', 'false');
            setAuthMode(requestedAuthMode === 'signin' ? 'signin' : 'signup');
            clearLandingHintsFromUrl();
        });
    } else {
        clearLandingHintsFromUrl();
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && loginFlowOverlay && loginFlowOverlay.classList.contains('active')) {
            closeLoginFlow();
        }
    });

    // Form Submissions
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = loginForm.querySelector('input[type="email"]').value;
            const password = loginForm.querySelector('input[type="password"]').value;

            if (email && password) {
                try {
                    const { user } = await authFetch('/signin', { email, password });
                    setClientUser(user);
                    window.location.href = 'index-app.html';
                } catch (error) {
                    showAuthError(error.message);
                }
            }
        });
    }

    if (authSigninForm) {
        authSigninForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = authSigninForm.querySelector('input[type="email"]').value;
            const password = authSigninForm.querySelector('input[type="password"]').value;

            if (email && password) {
                try {
                    const { user } = await authFetch('/signin', { email, password });
                    setClientUser(user);
                    window.location.href = 'index-app.html';
                } catch (error) {
                    showAuthError(error.message);
                }
            }
        });
    }

    if (authSignupForm) {
        authSignupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const firstNameInput = document.getElementById('signupFirstName');
            const lastNameInput = document.getElementById('signupLastName');
            const emailInput = document.getElementById('signupEmail');
            const phoneInput = document.getElementById('signupPhone');
            const countryCodeInput = document.getElementById('signupCountryCode');
            const passwordInput = document.getElementById('signupPassword');
            const firstName = firstNameInput ? firstNameInput.value.trim() : '';
            const lastName = lastNameInput ? lastNameInput.value.trim() : '';
            const email = emailInput ? emailInput.value.trim() : '';
            const phone = phoneInput ? phoneInput.value.trim() : '';
            const countryCode = countryCodeInput ? countryCodeInput.value : '';
            const password = passwordInput ? passwordInput.value : '';

            if (firstName && email && phone && password) {
                try {
                    const { user } = await authFetch('/signup', {
                        firstName,
                        lastName,
                        email,
                        phone,
                        countryCode,
                        password
                    });
                    setClientUser(user);
                    window.location.href = 'index-app.html';
                } catch (error) {
                    showAuthError(error.message);
                }
            } else {
                showAuthError('Please complete all required fields.');
            }
        });
    }

    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = signupForm.querySelector('input[type="text"]').value;
            const email = signupForm.querySelector('input[type="email"]').value;
            const password = signupForm.querySelector('input[type="password"]').value;

            if (name && email && password) {
                const [firstName, ...rest] = name.trim().split(/\s+/);
                try {
                    const { user } = await authFetch('/signup', {
                        firstName,
                        lastName: rest.join(' '),
                        email,
                        password
                    });
                    setClientUser(user);
                    window.location.href = 'index-app.html';
                } catch (error) {
                    showAuthError(error.message);
                }
            }
        });
    }

    // CTA Buttons
    document.querySelectorAll('#ctaNav, #ctaHero, #ctaBottom').forEach(btn => {
        btn.addEventListener('click', () => {
            showSignupModal(null, btn);
        });
    });

    // Particle Animation
    class ParticleSystem {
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
            const count = Math.floor((this.canvas.width * this.canvas.height) / 20000);
            for (let i = 0; i < count; i++) {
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
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const color = isDark ? 'rgba(129, 140, 248, 0.3)' : 'rgba(99, 102, 241, 0.2)';
            
            this.particles.forEach(p => {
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
                this.particles.slice(i + 1).forEach(p2 => {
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

    // Scroll Animations
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    document.querySelectorAll('.workflow-card, .feature-card, .price-card').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });

    // Section-level slide-in on scroll
    const sectionObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
        });
    }, {
        threshold: 0.15,
        rootMargin: '0px 0px -60px 0px'
    });

    document.querySelectorAll('.workflow, .features, .pricing, .cta, .footer').forEach((section) => {
        section.classList.add('scroll-slide-section');
        sectionObserver.observe(section);
    });

    // Scroll progress indicator + section navigation dots
    const progressIndicator = document.querySelector('.scroll-progress-indicator');
    const progressDot = document.querySelector('.scroll-progress-dot');
    const pageScrollProgressFill = document.getElementById('pageScrollProgressFill');
    const sectionDotsNav = document.querySelector('.section-nav-dots');
    const pageSections = Array.from(document.querySelectorAll('section, footer'));
    let progressTargetY = 0;
    let progressCurrentY = 0;
    let progressRafId = 0;

    const animateProgressDot = () => {
        if (!progressDot) return;
        progressRafId = requestAnimationFrame(animateProgressDot);
        progressCurrentY += (progressTargetY - progressCurrentY) * 0.2;
        progressDot.style.transform = `translate(-50%, ${progressCurrentY.toFixed(2)}px)`;
        if (Math.abs(progressTargetY - progressCurrentY) < 0.08) {
            progressCurrentY = progressTargetY;
            progressDot.style.transform = `translate(-50%, ${progressCurrentY.toFixed(2)}px)`;
            cancelAnimationFrame(progressRafId);
            progressRafId = 0;
        }
    };

    const syncScrollProgress = () => {
        const scrollMax = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
        const scrollRatio = Math.min(window.scrollY / scrollMax, 1);

        if (pageScrollProgressFill) {
            pageScrollProgressFill.style.width = `${(scrollRatio * 100).toFixed(2)}%`;
        }

        if (!progressIndicator || !progressDot) return;
        const maxTravel = Math.max(progressIndicator.clientHeight - progressDot.offsetHeight, 0);
        progressTargetY = maxTravel * scrollRatio;
        if (!progressRafId) animateProgressDot();
    };

    const sectionDotButtons = [];
    const setActiveSectionDot = (activeIndex) => {
        sectionDotButtons.forEach((btn, index) => {
            btn.classList.toggle('is-active', index === activeIndex);
        });
    };

    if (sectionDotsNav && pageSections.length > 0) {
        pageSections.forEach((section, index) => {
            if (!section.id) section.id = `section-${index + 1}`;
            const dotButton = document.createElement('button');
            dotButton.type = 'button';
            dotButton.className = 'section-nav-dot';
            dotButton.setAttribute('aria-label', `Go to ${section.id}`);
            dotButton.addEventListener('click', () => {
                section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            sectionDotsNav.appendChild(dotButton);
            sectionDotButtons.push(dotButton);
        });

        const activeSectionObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const activeIndex = pageSections.indexOf(entry.target);
                if (activeIndex >= 0) setActiveSectionDot(activeIndex);
            });
        }, {
            threshold: 0.55
        });

        pageSections.forEach((section) => activeSectionObserver.observe(section));
        setActiveSectionDot(0);
    }

    // Always-visible custom scrollbar indicator
    const scrollIndicator = document.querySelector('.custom-scrollbar');
    const scrollIndicatorThumb = document.querySelector('.custom-scrollbar-thumb');
    let thumbCurrentY = 0;
    let thumbTargetY = 0;
    let rafId = 0;
    let idleTimer = null;

    const syncCustomScrollbar = () => {
        if (!scrollIndicator || !scrollIndicatorThumb) return;
        const viewportHeight = window.innerHeight;
        const fullHeight = document.documentElement.scrollHeight;
        const maxPageScroll = Math.max(fullHeight - viewportHeight, 1);
        const scrollProgress = Math.min(window.scrollY / maxPageScroll, 1);

        const trackInnerHeight = scrollIndicator.clientHeight - 8;
        const thumbHeight = scrollIndicatorThumb.offsetHeight;
        const maxThumbTravel = Math.max(trackInnerHeight - thumbHeight, 0);
        thumbTargetY = Math.round(maxThumbTravel * scrollProgress);

        const shouldShow = fullHeight > viewportHeight + 20;
        scrollIndicator.classList.toggle('is-hidden', !shouldShow);
        if (!shouldShow) return;

        scrollIndicator.classList.add('is-active');
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
            scrollIndicator.classList.remove('is-active');
        }, 520);

        if (!rafId) animateThumb();
    };

    const animateThumb = () => {
        rafId = requestAnimationFrame(animateThumb);
        thumbCurrentY += (thumbTargetY - thumbCurrentY) * 0.18;
        scrollIndicatorThumb.style.transform = `translateY(${thumbCurrentY.toFixed(2)}px)`;
        if (Math.abs(thumbTargetY - thumbCurrentY) < 0.08) {
            thumbCurrentY = thumbTargetY;
            scrollIndicatorThumb.style.transform = `translateY(${thumbCurrentY.toFixed(2)}px)`;
            cancelAnimationFrame(rafId);
            rafId = 0;
        }
    };

    const onScrollUiSync = () => {
        syncScrollProgress();
        syncCustomScrollbar();
    };

    window.addEventListener('scroll', onScrollUiSync, { passive: true });
    window.addEventListener('resize', syncCustomScrollbar);
    window.addEventListener('resize', syncScrollProgress);
    syncScrollProgress();
    syncCustomScrollbar();

    // Initialize
    document.addEventListener('DOMContentLoaded', () => {
        new ParticleSystem();
        syncScrollProgress();
        syncCustomScrollbar();
        showCookiesNotification();
    });

    // Cookies Notification Functions
    function showCookiesNotification() {
        // Check if user has already made a choice
        fetch('/api/cookies/status', { credentials: 'include' })
            .then(response => response.json())
            .then(data => {
                if (data.hasConsent) return; // Don't show if already consented
                
                const notification = document.getElementById('cookiesNotification');
                if (!notification) return;
                
                setTimeout(() => {
                    notification.classList.add('show');
                }, 2000);
            })
            .catch(() => {
                // Fallback to localStorage check
                const cookiesAccepted = localStorage.getItem('cookiesAccepted');
                if (cookiesAccepted) return;
                
                const notification = document.getElementById('cookiesNotification');
                if (!notification) return;
                
                setTimeout(() => {
                    notification.classList.add('show');
                }, 2000);
            });
    }

    window.acceptCookies = function() {
        // Send to server
        fetch('/api/cookies/consent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ consent: 'accepted' })
        })
        .then(response => response.json())
        .then(() => {
            localStorage.setItem('cookiesAccepted', 'true');
            hideCookiesNotification();
        })
        .catch(() => {
            // Fallback to localStorage only
            localStorage.setItem('cookiesAccepted', 'true');
            hideCookiesNotification();
        });
    };

    window.declineCookies = function() {
        // Send to server
        fetch('/api/cookies/consent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ consent: 'declined' })
        })
        .then(response => response.json())
        .then(() => {
            localStorage.setItem('cookiesAccepted', 'false');
            hideCookiesNotification();
        })
        .catch(() => {
            // Fallback to localStorage only
            localStorage.setItem('cookiesAccepted', 'false');
            hideCookiesNotification();
        });
    };

    function hideCookiesNotification() {
        const notification = document.getElementById('cookiesNotification');
        if (!notification) return;
        
        notification.classList.remove('show');
        setTimeout(() => {
            notification.remove();
        }, 400);
    }
})();


