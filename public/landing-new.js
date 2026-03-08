(function() {
    // Full-screen intro video at site open, then reveal landing page
    const introOverlay = document.getElementById('introOverlay');
    const introVideo = document.getElementById('introVideo');
    const INTRO_FALLBACK_MS = 5000;

    if (introOverlay && introVideo) {
        let isClosed = false;
        let fallbackTimer = null;

        const revealWebsite = () => {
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
            playPromise.catch(() => {
                setTimeout(revealWebsite, 1200);
            });
        }

        introVideo.addEventListener('ended', revealWebsite);
        introVideo.addEventListener('error', revealWebsite);
        introVideo.addEventListener('loadedmetadata', () => {
            const durationMs = Number.isFinite(introVideo.duration) ? Math.round(introVideo.duration * 1000) : 0;
            const timeoutMs = durationMs > 0 ? durationMs + 40 : INTRO_FALLBACK_MS;
            fallbackTimer = setTimeout(revealWebsite, timeoutMs);
        });
        fallbackTimer = setTimeout(revealWebsite, INTRO_FALLBACK_MS);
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
        if (window.scrollY > 50) {
            navbar.style.boxShadow = '0 4px 20px rgba(0,0,0,0.1)';
        } else {
            navbar.style.boxShadow = 'none';
        }
    });

    // Modal Functions
    window.showLoginModal = function(e, trigger) {
        e?.preventDefault();
        document.getElementById('loginModal').classList.add('active');
        document.getElementById('signupModal').classList.remove('active');
    };

    window.closeLoginModal = function() {
        document.getElementById('loginModal').classList.remove('active');
    };

    window.showSignupModal = function(e, trigger) {
        e?.preventDefault();
        document.getElementById('signupModal').classList.add('active');
        document.getElementById('loginModal').classList.remove('active');
    };

    window.closeSignupModal = function() {
        document.getElementById('signupModal').classList.remove('active');
    };

    // Close modal on outside click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });

    // Form Submissions
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');

    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = loginForm.querySelector('input[type="email"]').value;
            const password = loginForm.querySelector('input[type="password"]').value;
            
            if (email && password) {
                localStorage.setItem('userLoggedIn', 'true');
                localStorage.setItem('userEmail', email);
                window.location.href = 'index-app.html';
            }
        });
    }

    if (signupForm) {
        signupForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = signupForm.querySelector('input[type="text"]').value;
            const email = signupForm.querySelector('input[type="email"]').value;
            const password = signupForm.querySelector('input[type="password"]').value;
            
            if (name && email && password) {
                localStorage.setItem('userLoggedIn', 'true');
                localStorage.setItem('userEmail', email);
                localStorage.setItem('userName', name);
                window.location.href = 'index-app.html';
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

    // Initialize
    document.addEventListener('DOMContentLoaded', () => {
        new ParticleSystem();
    });
})();
