(() => {
  'use strict';

  /* ========================================================================
     1. ACTIVE NAVIGATION HIGHLIGHTING
     ======================================================================== */
  function initActiveNavigation() {
    const navLinks = Array.from(document.querySelectorAll('.nav-link[data-nav]'));
    if (!navLinks.length || !('IntersectionObserver' in window)) return;

    const sectionTargets = [
      { el: document.getElementById('home'), navKey: 'home' },
      { el: document.getElementById('work'), navKey: 'work' },
      { el: document.getElementById('experience'), navKey: 'experience' },
      { el: document.getElementById('contact'), navKey: 'contact' },
      ...Array.from(document.querySelectorAll('.project-section')).map((el) => ({
        el,
        navKey: 'portofolio'
      }))
    ].filter((item) => item.el);


    const visibleRatios = new Map();
    const indicator = document.querySelector('.nav-live');

    function moveIndicator(activeLink) {
      if (!indicator || !activeLink) return;
      indicator.style.width = `${activeLink.offsetWidth}px`;
      indicator.style.height = `${activeLink.offsetHeight}px`;
      indicator.style.transform = `translate(${activeLink.offsetLeft}px, ${activeLink.offsetTop}px)`;
      indicator.style.opacity = '1';
    }

    function setActiveNav(navKey) {
      let activeLink = null;
      navLinks.forEach((link) => {
        const isMatch = link.dataset.nav === navKey;
        link.classList.toggle('is-active', isMatch);
        if (isMatch) {
          link.setAttribute('aria-current', 'page');
          activeLink = link;
        } else {
          link.removeAttribute('aria-current');
        }
      });
      moveIndicator(activeLink);
    }

    window.addEventListener('resize', () => {
      const current = document.querySelector('.nav-link.is-active');
      if (current) moveIndicator(current);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          visibleRatios.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0);
        });

        let bestKey = 'home';
        let bestScore = -1;

        sectionTargets.forEach(({ el, navKey }) => {
          const ratio = visibleRatios.get(el) || 0;
          if (ratio > bestScore) {
            bestScore = ratio;
            bestKey = navKey;
          }
        });

        if (bestScore > 0) {
          setActiveNav(bestKey);
        }
      },
      {
        rootMargin: '-18% 0px -35% 0px',
        threshold: [0, 0.15, 0.35, 0.6]
      }
    );

    sectionTargets.forEach(({ el }) => observer.observe(el));
  }

  /* ========================================================================
     2. SCROLL REVEAL ANIMATIONS
     ======================================================================== */
  function initScrollReveal() {
    const groups = document.querySelectorAll('.reveal-group');
    groups.forEach((group) => {
      const items = group.querySelectorAll('.reveal-item');
      items.forEach((item, index) => {
        item.style.setProperty('--reveal-delay', `${Math.min(index * 75, 300)}ms`);
      });
    });

    const revealItems = document.querySelectorAll('.reveal-item');
    if (!revealItems.length) return;

    if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) {
      revealItems.forEach((item) => item.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          } else {
            entry.target.classList.remove('is-visible');
          }
        });
      },
      {
        rootMargin: '0px 0px -6% 0px',
        threshold: 0.06
      }
    );

    revealItems.forEach((item) => observer.observe(item));
  }

  /* ========================================================================
     4. AUTO-PLAYING PROJECT VIDEOS (PAUSE WHEN OFF-SCREEN)
     ======================================================================== */
  function initProjectVideos() {
    const videos = Array.from(document.querySelectorAll('.project-video'));
    if (!videos.length) return;

    const blockedVideos = new Set();

    function tryPlay(video) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          blockedVideos.add(video);
        });
      }
    }

    if ('IntersectionObserver' in window) {
      const videoObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const video = entry.target;
            if (entry.isIntersecting) {
              tryPlay(video);
            } else {
              video.pause();
            }
          });
        },
        { rootMargin: '220px 0px' }
      );

      videos.forEach((video) => videoObserver.observe(video));
    } else {
      videos.forEach((video) => tryPlay(video));
    }

    // Retry playback on first user interaction if browser initially blocked autoplay
    function retryBlockedVideos() {
      if (!blockedVideos.size) return;
      blockedVideos.forEach((video) => {
        tryPlay(video);
      });
      blockedVideos.clear();
    }

    window.addEventListener('pointerdown', retryBlockedVideos, { once: true, passive: true });
    window.addEventListener('keydown', retryBlockedVideos, { once: true, passive: true });
  }

  /* ========================================================================
     5. SUBTLE SEAM-SAFE BACKGROUND PARALLAX
     ======================================================================== */
  function initParallaxLayers() {
    const layers = Array.from(document.querySelectorAll('[data-parallax]'));
    if (!layers.length || reducedMotionQuery.matches) return;

    let ticking = false;

    function updateParallax() {
      ticking = false;
      const scrollY = window.scrollY || window.pageYOffset;

      // Read parent bounds first, then write clamped translate3d
      const updates = layers.map((layer) => {
        const parent = layer.parentElement;
        const rect = parent ? parent.getBoundingClientRect() : layer.getBoundingClientRect();
        const factor = parseFloat(layer.dataset.parallax) || 0;
        const centerOffset = rect.top + rect.height * 0.5 - window.innerHeight * 0.5;
        const shift = Math.max(-18, Math.min(18, -centerOffset * factor));
        return { layer, shift, scrollY };
      });

      updates.forEach(({ layer, shift }) => {
        layer.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      });
    }

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(updateParallax);
        }
      },
      { passive: true }
    );

    updateParallax();
  }

  /* ========================================================================
     6. THUMBNAIL LIGHTBOX VIEWER
     ======================================================================== */
  function initLightbox() {
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxCaption = document.getElementById('lightbox-caption');
    const prevBtn = document.getElementById('lightbox-prev');
    const nextBtn = document.getElementById('lightbox-next');
    const thumbButtons = Array.from(document.querySelectorAll('.thumb-btn'));

    if (!lightbox || !lightboxImg || !lightboxCaption || !thumbButtons.length) return;

    let activeGroup = [];
    let activeIndex = 0;
    let lastTrigger = null;

    function showSlide(index) {
      if (!activeGroup.length) return;
      activeIndex = (index + activeGroup.length) % activeGroup.length;
      const btn = activeGroup[activeIndex];
      lightboxImg.src = btn.dataset.lightboxSrc || '';
      lightboxImg.alt = btn.dataset.lightboxAlt || '';
      lightboxCaption.textContent = btn.dataset.lightboxAlt || '';
    }

    function openLightbox(triggerBtn) {
      const groupName = triggerBtn.dataset.lightboxGroup;
      activeGroup = thumbButtons.filter((btn) => btn.dataset.lightboxGroup === groupName);
      activeIndex = Math.max(0, activeGroup.indexOf(triggerBtn));
      lastTrigger = triggerBtn;

      showSlide(activeIndex);
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';

      const closeBtn = lightbox.querySelector('.lightbox-close');
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      lightboxImg.src = '';
      document.body.style.overflow = '';
      if (lastTrigger) {
        lastTrigger.focus();
        lastTrigger = null;
      }
    }

    thumbButtons.forEach((btn) => {
      btn.addEventListener('click', () => openLightbox(btn));
    });

    lightbox.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-lightbox-close')) {
        closeLightbox();
      }
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => showSlide(activeIndex - 1));
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => showSlide(activeIndex + 1));
    }

    document.addEventListener('keydown', (e) => {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        showSlide(activeIndex - 1);
      } else if (e.key === 'ArrowRight') {
        showSlide(activeIndex + 1);
      }
    });
  }

  /* ========================================================================
     BOOTSTRAP
     ======================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    initActiveNavigation();
    initScrollReveal();
    initPortfolioCarousel();
    initProjectVideos();
    initParallaxLayers();
    initLightbox();
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  // 1. Dynamic Footer Year
  const yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // 2. Mobile Navigation Toggle
  const navToggle = document.querySelector('.nav-toggle');
  const siteNav = document.getElementById('site-nav');

  if (navToggle && siteNav) {
    navToggle.addEventListener('click', () => {
      const isOpen = siteNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    siteNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        siteNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // 3. Project Category Filtering
  const filterButtons = document.querySelectorAll('.filter-btn');
  const projectCards = document.querySelectorAll('.project-card');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.dataset.filter;
      projectCards.forEach((card) => {
        const tags = (card.dataset.tags || '').split(' ');
        if (filter === 'all' || tags.includes(filter)) {
          card.classList.remove('hidden');
        } else {
          card.classList.add('hidden');
        }
      });
    });
  });

  // 4. Scroll Reveal via IntersectionObserver
  const revealElements = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    revealElements.forEach((el) => observer.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add('is-visible'));
  }

  // 5. Image Lightbox Preview
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.querySelector('.lightbox-close');

  document.querySelectorAll('.project-thumb img').forEach((img) => {
    img.addEventListener('click', () => {
      if (!lightbox || !lightboxImg) return;
      lightboxImg.src = img.src;
      lightboxImg.alt = img.alt;
      if (lightboxCaption) lightboxCaption.textContent = img.alt;
      lightbox.classList.add('open');
      lightbox.setAttribute('aria-hidden', 'false');
    });
  });

  const closeLightbox = () => {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
  };

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });
});