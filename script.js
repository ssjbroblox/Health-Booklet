(function() {
  'use strict';

  const pagesContainer = document.getElementById('pagesContainer');
  const pages = Array.from(document.querySelectorAll('.page'));
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const pageLabel = document.getElementById('pageLabel');
  const pageDots = document.getElementById('pageDots');

  const totalPages = pages.length;
  const totalSpreads = totalPages - 1;
  let currentSpread = 0;

  // ─── 3D Mouse Parallax ───────────────────────────────
  const bookScene = document.querySelector('.book-scene');
  const book = document.querySelector('.book');
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  let idleTimeout = null;
  let idleAnimId = null;
  const IDLE_DELAY = 2500; // ms before idle sway kicks in

  function updateTilt(tiltX, tiltY, instant) {
    book.style.setProperty('--tilt-x', `${tiltX}deg`);
    book.style.setProperty('--tilt-y', `${tiltY}deg`);
    if (instant) {
      book.style.transition = 'none';
      // Force reflow
      void book.offsetHeight;
      book.style.transition = '';
    }
  }

  function handleMouseMove(e) {
    stopIdleSway();

    const rect = bookScene.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // Normalize mouse position: -1 to 1
    const relX = (e.clientX - centerX) / (rect.width / 2);
    const relY = (e.clientY - centerY) / (rect.height / 2);

    // Clamp
    const clampedX = Math.max(-1, Math.min(1, relX));
    const clampedY = Math.max(-1, Math.min(1, relY));

    // Map to tilt angles: rotateY follows horizontal, rotateX follows vertical
    const tiltY = clampedX * 10;   // ±10° Y rotation (left-right)
    const tiltX = -6 + clampedY * 4; // base -6°, ±4° range

    updateTilt(tiltX, tiltY);

    // Schedule idle sway
    idleTimeout = setTimeout(startIdleSway, IDLE_DELAY);
  }

  function handleMouseLeave() {
    // Smoothly return to resting position
    clearTimeout(idleTimeout);
    updateTilt(-6, 0);
    // Start idle sway after a brief pause
    idleTimeout = setTimeout(startIdleSway, 800);
  }

  function startIdleSway() {
    if (idleAnimId) return;
    const startTime = performance.now();

    function sway(time) {
      const elapsed = (time - startTime) / 1000;
      // Gentle, slow sine-wave motion
      const swayX = Math.sin(elapsed * 0.5) * 1.8;
      const swayY = Math.sin(elapsed * 0.35 + 0.5) * 2.5;
      const tiltX = -6 + swayX;
      const tiltY = swayY;
      book.style.setProperty('--tilt-x', `${tiltX}deg`);
      book.style.setProperty('--tilt-y', `${tiltY}deg`);
      idleAnimId = requestAnimationFrame(sway);
    }

    idleAnimId = requestAnimationFrame(sway);
  }

  function stopIdleSway() {
    if (idleAnimId) {
      cancelAnimationFrame(idleAnimId);
      idleAnimId = null;
    }
    clearTimeout(idleTimeout);
  }

  // Attach mouse listeners only on non-touch devices
  if (!isTouchDevice && bookScene) {
    bookScene.addEventListener('mousemove', handleMouseMove);
    bookScene.addEventListener('mouseleave', handleMouseLeave);

    // Start with idle sway after initial load
    setTimeout(startIdleSway, 1000);
  } else {
    // On touch, just apply the resting angle
    updateTilt(-6, 0, true);
  }

  // ─── Init ──────────────────────────────────────────────
  function init() {
    for (let i = 0; i < totalPages; i++) {
      const dot = document.createElement('button');
      dot.className = 'page-dot' + (i === 0 ? ' active' : '');
      dot.setAttribute('aria-label', `Go to page ${i + 1}`);
      dot.addEventListener('click', () => goToPage(i));
      pageDots.appendChild(dot);
    }
    updateUI();
  }

  // ─── Flip Logic ────────────────────────────────────────
  function flipTo(spreadIndex) {
    spreadIndex = Math.max(0, Math.min(spreadIndex, totalSpreads));

    for (let i = 0; i < totalPages; i++) {
      const page = pages[i];
      if (i < spreadIndex) {
        page.classList.add('flipped');
        page.style.zIndex = i + 1;
      } else {
        page.classList.remove('flipped');
        page.style.zIndex = totalPages - i;
      }
    }

    currentSpread = spreadIndex;
    updateUI();
  }

  function nextPage() {
    if (currentSpread < totalSpreads) {
      flipTo(currentSpread + 1);
    }
  }

  function prevPage() {
    if (currentSpread > 0) {
      flipTo(currentSpread - 1);
    }
  }

  function goToPage(pageIndex) {
    flipTo(pageIndex);
  }

  // ─── UI Update ─────────────────────────────────────────
  function updateUI() {
    prevBtn.disabled = currentSpread === 0;
    nextBtn.disabled = currentSpread === totalSpreads;
    pageLabel.textContent = `${currentSpread + 1} / ${totalPages}`;

    const dots = pageDots.querySelectorAll('.page-dot');
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === currentSpread);
    });
  }

  // ─── Event Listeners ──────────────────────────────────
  prevBtn.addEventListener('click', prevPage);
  nextBtn.addEventListener('click', nextPage);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      nextPage();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevPage();
    }
  });

  pagesContainer.addEventListener('click', (e) => {
    const rect = pagesContainer.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const relX = x / rect.width;

    if (e.target.closest('.nav-btn')) return;

    if (relX > 0.6) {
      nextPage();
    } else if (relX < 0.4) {
      prevPage();
    }
  });

  // ─── Touch support ─────────────────────────────────────
  let touchStartX = 0;
  pagesContainer.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });

  pagesContainer.addEventListener('touchend', (e) => {
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) nextPage();
      else prevPage();
    }
  }, { passive: true });

  // ─── Start ─────────────────────────────────────────────
  init();
  flipTo(0);

})();
