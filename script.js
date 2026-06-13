// Client logic for Mum's Birthday E-Invitation

// Paste your Google Apps Script Web App URL here!
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx4cFlw6Hr9XhHrYbI2MtGRWJxBzwk2xBMfADR1dtcjmrB35x5t0GyVFxsakknymHAn/exec";

document.addEventListener("DOMContentLoaded", () => {
  // Initialize Lucide Icons
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Register GSAP ScrollTrigger
  if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  // --- STATE SYSTEM ---
  let currentScene = 1;
  let attendanceState = null; // null initially
  let audioBlob = null;
  let audioPreview = null;
  let mediaRecorder = null;
  let audioChunks = [];
  let stream = null;
  let timerInterval = null;
  let timerSeconds = 0;
  let isSubmitting = false;

  // --- DOM ELEMENTS ---
  const headerNav = document.querySelector(".header-nav");
  const navButtons = document.querySelectorAll(".nav-btn");
  const logo = document.getElementById("nav-logo");

  const scenes = {
    1: document.getElementById("intro-scene"),
    2: document.getElementById("timeline-scene"),
    3: document.getElementById("rsvp-scene"),
  };

  // Button triggers
  const btnEnterSurprise = document.getElementById("btn-enter-surprise");
  const btnBackIntro = document.getElementById("btn-back-intro");
  const btnBackIntroFoot = document.getElementById("btn-back-intro-foot");
  const btnGoRsvp = document.getElementById("btn-go-rsvp");
  const btnBackMemories = document.getElementById("btn-back-memories");

  // Hero Card Elements
  const heroCardContainer = document.getElementById("hero-card-container");
  const heroCard = document.getElementById("hero-card");

  // Timeline Scroll elements
  const scrollTimelineWrapper = document.getElementById("scroll-timeline-wrapper");
  const activeLine = document.getElementById("timeline-active-line");
  const timelineItems = document.querySelectorAll(".timeline-item");
  const scrapbookItems = document.querySelectorAll(".scrapbook-item");

  // RSVP Form Elements
  const toggleAttending = document.getElementById("toggle-attending");
  const toggleAbsent = document.getElementById("toggle-absent");
  const rsvpFormCard = document.getElementById("rsvp-form-card");
  const rsvpSuccessCard = document.getElementById("rsvp-success-card");
  const rsvpSuccessMessage = document.getElementById("rsvp-success-message");
  const btnRsvpAnother = document.getElementById("btn-rsvp-another");
  
  const formFieldsWrapper = document.getElementById("form-fields-wrapper");
  const inviteForm = document.getElementById("invite-form");
  const inputName = document.getElementById("input-name");
  const selectGuests = document.getElementById("select-guests");
  const textareaMessage = document.getElementById("input-message");
  const labelMessage = document.getElementById("label-message");
  const submitBtnText = document.getElementById("submit-btn-text");
  const btnRsvpSubmit = document.getElementById("btn-rsvp-submit");

  // Group wrappers
  const groupGuests = document.getElementById("group-guests");
  const groupPlate = document.getElementById("group-plate");
  const inputPlate = document.getElementById("input-plate");
  const groupRecorder = document.getElementById("group-recorder");

  // Voice Wishes Elements
  const voiceStatusTitle = document.getElementById("voice-status-title");
  const voiceTimerDisplay = document.getElementById("voice-timer-display");
  const voiceTimerLabel = document.getElementById("voice-timer-label");
  const voiceFallbackWarn = document.getElementById("voice-fallback-warn");
  const voiceControlBar = document.getElementById("voice-control-bar");
  
  const btnRecordMic = document.getElementById("btn-record-mic");
  const btnRecordStop = document.getElementById("btn-record-stop");
  const btnRecordPlay = document.getElementById("btn-record-play");
  const btnRecordPause = document.getElementById("btn-record-pause");
  const btnRecordReset = document.getElementById("btn-record-reset");

  const pulseRing1 = document.getElementById("voice-pulse-ring-1");
  const pulseRing2 = document.getElementById("voice-pulse-ring-2");

  // Contact Links
  const btnAddCalendar = document.getElementById("btn-add-calendar");

  // Helper to convert Blob to base64 string
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result.split(',')[1];
        resolve(base64String);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  const isLocalFile = window.location.protocol === "file:";

  async function apiSubmitRSVP(data) {
    if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.includes("YOUR_DEPLOYED")) {
      console.log("APPS_SCRIPT_URL is not set. Falling back to mock submission:", data);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return {
        success: true,
        message: `[MOCK] Thank you, ${data.name}! Your RSVP has been saved. Please configure APPS_SCRIPT_URL for actual Sheets storage.`,
      };
    }

    const fetchOptions = {
      method: "POST",
      headers: {
        "Content-Type": "text/plain"
      },
      body: JSON.stringify(data)
    };

    if (isLocalFile) {
      fetchOptions.mode = "no-cors";
    }

    const response = await fetch(APPS_SCRIPT_URL, fetchOptions);

    if (isLocalFile) {
      return {
        success: true,
        message: `Thank you, ${data.name}! Your RSVP for ${data.guests} guest(s) has been successfully recorded. We look forward to celebrating with you!`,
      };
    }

    const res = await response.json();
    if (!res.success) throw new Error(res.error || "Failed to submit RSVP");
    return {
      success: true,
      message: `Thank you, ${data.name}! Your RSVP for ${data.guests} guest(s) has been successfully recorded. We look forward to celebrating with you!`,
    };
  }

  async function apiSubmitVoiceWish(data) {
    if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.includes("YOUR_DEPLOYED")) {
      console.log("APPS_SCRIPT_URL is not set. Falling back to mock voice submission:", data);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return {
        success: true,
        message: `[MOCK] Your wish has been recorded. Please configure APPS_SCRIPT_URL for actual Sheets & Drive storage.`,
      };
    }

    let audioData = "";
    if (data.audioBlob) {
      audioData = await blobToBase64(data.audioBlob);
    }

    const payload = {
      name: data.name,
      message: data.message,
      audioData: audioData
    };

    const fetchOptions = {
      method: "POST",
      headers: {
        "Content-Type": "text/plain"
      },
      body: JSON.stringify(payload)
    };

    if (isLocalFile) {
      fetchOptions.mode = "no-cors";
    }

    const response = await fetch(APPS_SCRIPT_URL, fetchOptions);

    if (isLocalFile) {
      return {
        success: true,
        message: `Your heartfelt wishes have been recorded and saved for Mum! Thank you so much, ${data.name}.`,
      };
    }

    const res = await response.json();
    if (!res.success) throw new Error(res.error || "Failed to submit voice wish");
    return {
      success: true,
      message: `Your heartfelt wishes have been recorded and saved for Mum! Thank you so much, ${data.name}.`,
    };
  }


  // ================= 1. SCENE ROUTER SYSTEM =================
  
  // --- STARTUP SEQUENCE (CELEBRATORY BALLOON REVEAL OVERLAY) ---
  function runBalloonRevealSequence() {
    const overlay = document.getElementById("balloon-overlay");
    const container = document.getElementById("balloon-container");
    if (!overlay || !container) return;

    // Disable body pointer events during balloon sequence
    document.body.style.pointerEvents = "none";

    const header = document.querySelector(".header-nav");
    const main = document.querySelector(".main-container");
    const footer = document.querySelector(".global-footer");

    // Set initial states
    window.gsap.set([header, main, footer], { opacity: 0, visibility: "hidden" });
    if (scenes[1]) window.gsap.set(scenes[1], { opacity: 0 });
    window.gsap.set(".animate-y", { y: 35, opacity: 0 });
    if (heroCard) window.gsap.set(heroCard, { scale: 0.95, opacity: 0, rotateY: -15 });
    const sparklesGroup = document.getElementById("sparkles-container");
    if (sparklesGroup) window.gsap.set(sparklesGroup, { scale: 0, opacity: 0 });

    const balloonColors = ["#b76e79", "#d0755a", "#faf6f0", "#efeae2", "#d4af37"];
    const totalBalloons = 14;

    function createBalloon(index) {
      const balloon = document.createElement("div");
      balloon.className = "balloon";
      
      // Customize balloon color
      const color = balloonColors[index % balloonColors.length];
      balloon.style.backgroundColor = color;
      balloon.style.color = color; // Used for knot border currentColor

      // Add a string
      const string = document.createElement("div");
      string.className = "balloon-string";
      balloon.appendChild(string);

      // Random size
      const width = gsap.utils.random(45, 65);
      const height = width * 1.25;
      balloon.style.width = `${width}px`;
      balloon.style.height = `${height}px`;

      // Set random starting position at bottom
      const startX = gsap.utils.random(5, 95); // percentage
      balloon.style.left = `${startX}%`;

      container.appendChild(balloon);

      // Set up click pop
      balloon.addEventListener("click", () => {
        popBalloon(balloon);
      });

      // Float upward animation using GSAP
      const floatDuration = gsap.utils.random(1.2, 1.8);
      const delay = gsap.utils.random(0, 0.4);

      window.gsap.fromTo(balloon, 
        { y: window.innerHeight + 100 },
        { 
          y: -150, 
          duration: floatDuration, 
          delay: delay,
          ease: "power1.out",
          onComplete: () => {
            if (balloon.parentNode) {
              balloon.remove();
            }
          }
        }
      );

      // Lateral sway animation using GSAP
      window.gsap.to(balloon, {
        x: gsap.utils.random(-30, 30),
        duration: floatDuration * 0.5,
        repeat: 1,
        yoyo: true,
        ease: "sine.inOut",
        delay: delay
      });

      // Auto pop at around the upper-middle of screen
      setTimeout(() => {
        popBalloon(balloon);
      }, (delay + floatDuration * gsap.utils.random(0.5, 0.75)) * 1000);
    }

    // Generate balloons
    for (let i = 0; i < totalBalloons; i++) {
      createBalloon(i);
    }

    function popBalloon(balloon) {
      if (balloon.dataset.popped) return;
      balloon.dataset.popped = "true";

      const rect = balloon.getBoundingClientRect();
      const popX = rect.left + rect.width / 2;
      const popY = rect.top + rect.height / 2;

      // Sparkle explosion particles
      const particleCount = 8;
      for (let i = 0; i < particleCount; i++) {
        createSparkle(popX, popY, balloon.style.backgroundColor);
      }

      // Pop visual scale & fade animation
      window.gsap.to(balloon, {
        scale: 1.4,
        opacity: 0,
        duration: 0.1,
        ease: "power2.out",
        onComplete: () => {
          if (balloon.parentNode) {
            balloon.remove();
          }
        }
      });
    }

    function createSparkle(x, y, color) {
      const particle = document.createElement("div");
      particle.className = "sparkle-particle";
      particle.style.backgroundColor = color;
      particle.style.left = `${x}px`;
      particle.style.top = `${y}px`;
      overlay.appendChild(particle);

      const angle = gsap.utils.random(0, Math.PI * 2);
      const distance = gsap.utils.random(30, 80);
      const destinationX = Math.cos(angle) * distance;
      const destinationY = Math.sin(angle) * distance;

      window.gsap.to(particle, {
        x: destinationX,
        y: destinationY,
        opacity: 0,
        scale: 0,
        duration: gsap.utils.random(0.4, 0.7),
        ease: "power2.out",
        onComplete: () => {
          particle.remove();
        }
      });
    }

    // After 1.8 seconds, finish reveal sequence
    setTimeout(() => {
      // Fade out overlay
      window.gsap.to(overlay, {
        opacity: 0,
        duration: 0.6,
        ease: "power2.inOut",
        onComplete: () => {
          overlay.style.display = "none";
          // Re-enable interactions
          document.body.style.pointerEvents = "auto";
        }
      });

      // Transition Scene 1 into view
      if (scenes[1]) {
        scenes[1].classList.add("active-scene");
      }
      window.gsap.set([header, main, footer], { visibility: "visible" });

      const introTimeline = window.gsap.timeline({
        defaults: { ease: "power3.out" }
      });

      introTimeline.to([header, footer], { opacity: 1, duration: 0.6 })
                   .to(main, { opacity: 1, duration: 0.6 }, "-=0.6")
                   .to(scenes[1], { opacity: 1, duration: 0.5 }, "-=0.4")
                   .to(".headline", { y: 0, opacity: 1, duration: 1 }, "-=0.3")
                   .to(".subheadline", { y: 0, opacity: 1, duration: 0.8 }, "-=0.7")
                   .to(".event-details-card", { y: 0, opacity: 1, duration: 0.8 }, "-=0.7")
                   .to(".cta-wrapper", { y: 0, opacity: 1, duration: 0.8 }, "-=0.6");

      if (heroCard) {
        introTimeline.to(heroCard, { scale: 1, opacity: 1, rotateY: 0, duration: 1.2, ease: "back.out(1.2)" }, "-=0.8");
      }
      if (sparklesGroup) {
        introTimeline.to(sparklesGroup, { scale: 1, opacity: 1, duration: 0.8 }, "-=0.8");
      }
      introTimeline.to(".scene-footer-bar", { y: 0, opacity: 1, duration: 0.6 }, "-=0.5");
    }, 1800);
  }

  function transitionTo(targetScene) {
    if (targetScene === currentScene) return;
    
    const currentEl = scenes[currentScene];
    const targetEl = scenes[targetScene];
    
    if (!currentEl || !targetEl) {
      // Cross-page navigation fallback
      if (targetScene === 1) {
        window.location.href = "index.html";
      } else if (targetScene === 2) {
        window.location.href = "index.html?scene=2";
      } else if (targetScene === 3) {
        window.location.href = "rsvp.html";
      }
      return;
    }

    // Disable clicks during transition to avoid interruption
    document.body.style.pointerEvents = "none";
    
    const exitTl = window.gsap.timeline({
      defaults: { ease: "power3.inOut" },
      onComplete: () => {
        // Hide previous scene fully
        if (currentEl) currentEl.classList.remove("active-scene");
        
        // Show target scene container
        if (targetEl) targetEl.classList.add("active-scene");
        
        // Jump scroll to top instantly
        window.scrollTo({ top: 0, behavior: "instant" });
        
        // Render target scene entrance animations
        playEntranceAnimation(targetScene);
      }
    });

    // Animate exit based on scene type
    if (currentScene === 1) {
      exitTl.to(".animate-y", { y: -30, opacity: 0, duration: 0.5, stagger: 0.08 })
            .to(heroCard, { scale: 0.95, y: -40, opacity: 0, rotateX: 10, duration: 0.6 }, "-=0.4")
            .to("#sparkles-container", { scale: 0, opacity: 0, duration: 0.4 }, "-=0.5")
            .to(currentEl, { opacity: 0, duration: 0.4 }, "-=0.3");
    } else if (currentScene === 2) {
      exitTl.to(".timeline-header-animate", { y: -30, opacity: 0, duration: 0.4, stagger: 0.05 })
            .to([".timeline-item", ".scrapbook-item"], { opacity: 0, scale: 0.97, y: -25, duration: 0.5, stagger: 0.05 }, "-=0.3")
            .to(".timeline-footer", { y: 20, opacity: 0, duration: 0.4 }, "-=0.4")
            .to(currentEl, { opacity: 0, duration: 0.4 }, "-=0.2");
    } else if (currentScene === 3) {
      exitTl.to(".rsvp-animate", { y: 30, opacity: 0, duration: 0.5, stagger: 0.05 })
            .to(currentEl, { opacity: 0, duration: 0.4 }, "-=0.3");
    }

    currentScene = targetScene;
    
    // Highlight header active nav button
    navButtons.forEach(btn => {
      const sceneNum = parseInt(btn.getAttribute("data-scene"), 10);
      if (sceneNum === targetScene) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });
  }

  // Entrance animations per scene
  function playEntranceAnimation(sceneNum) {
    const el = scenes[sceneNum];
    window.gsap.set(el, { opacity: 0 });
    
    const tl = window.gsap.timeline({
      defaults: { ease: "power3.out" },
      onComplete: () => {
        // Re-enable clicks
        document.body.style.pointerEvents = "auto";
        // Refresh ScrollTrigger calculations now that sizes/displays have shifted
        if (window.ScrollTrigger) {
          window.ScrollTrigger.refresh();
        }
      }
    });

    if (sceneNum === 1) {
      window.gsap.set(".animate-y", { y: 30, opacity: 0 });
      window.gsap.set(heroCard, { scale: 0.96, opacity: 0, rotateY: -10, y: 0, rotateX: 0 });
      window.gsap.set("#sparkles-container", { scale: 0, opacity: 0 });

      tl.to(el, { opacity: 1, duration: 0.5 })
        .to(".headline", { y: 0, opacity: 1, duration: 0.8 }, "-=0.2")
        .to(".subheadline", { y: 0, opacity: 1, duration: 0.6 }, "-=0.5")
        .to(".event-details-card", { y: 0, opacity: 1, duration: 0.6 }, "-=0.5")
        .to(".cta-wrapper", { y: 0, opacity: 1, duration: 0.6 }, "-=0.4")
        .to(heroCard, { scale: 1, opacity: 1, rotateY: 0, duration: 1, ease: "back.out(1.1)" }, "-=0.6")
        .to("#sparkles-container", { scale: 1, opacity: 1, duration: 0.6 }, "-=0.6")
        .to(".scene-footer-bar", { y: 0, opacity: 1, duration: 0.5 }, "-=0.4");

    } else if (sceneNum === 2) {
      window.gsap.set(".timeline-header-animate", { y: 30, opacity: 0 });
      window.gsap.set(".timeline-footer", { y: 20, opacity: 0 });
      
      // Reset scroll triggered items
      timelineItems.forEach(item => {
        const card = item.querySelector(".item-card");
        const text = item.querySelector(".item-text");
        window.gsap.set([card, text], { opacity: 0 });
      });

      scrapbookItems.forEach(item => {
        const card = item.querySelector(".scrapbook-polaroid");
        if (card) {
          window.gsap.set(card, { opacity: 0, y: 40, scale: 0.9 });
        }
      });

      tl.to(el, { opacity: 1, duration: 0.5 })
        .to(".timeline-header-animate", { y: 0, opacity: 1, duration: 0.7, stagger: 0.1 }, "-=0.2")
        .to(".timeline-footer", { y: 0, opacity: 1, duration: 0.5 }, "-=0.3");

      // Setup ScrollTrigger for central drawing line and item slide-ins
      setupTimelineScrollTriggers();

    } else if (sceneNum === 3) {
      window.gsap.set(".rsvp-animate", { y: 35, opacity: 0 });
      
      tl.to(el, { opacity: 1, duration: 0.5 })
        .to(".rsvp-animate", { y: 0, opacity: 1, duration: 0.8, stagger: 0.1 }, "-=0.2");
    }
  }

  // --- Navigation Link Bindings ---
  navButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const sceneNum = parseInt(btn.getAttribute("data-scene"), 10);
      if (!isNaN(sceneNum)) {
        transitionTo(sceneNum);
      }
    });
  });

  if (logo) {
    logo.addEventListener("click", () => {
      if (document.getElementById("intro-scene")) {
        transitionTo(1);
      } else {
        window.location.href = "index.html";
      }
    });
  }

  // Action Button Bindings
  if (btnEnterSurprise) btnEnterSurprise.addEventListener("click", () => transitionTo(2));
  if (btnBackIntro) btnBackIntro.addEventListener("click", () => transitionTo(1));
  if (btnBackIntroFoot) btnBackIntroFoot.addEventListener("click", () => transitionTo(1));
  if (btnGoRsvp) btnGoRsvp.addEventListener("click", () => transitionTo(3));
  if (btnBackMemories) btnBackMemories.addEventListener("click", () => transitionTo(2));


  // ================= 2. 3D CURSOR PARALLAX TILT PHYSICS =================

  // Page 1: Hero card 3D tilt
  if (heroCardContainer && heroCard) {
    heroCardContainer.addEventListener("mousemove", (e) => {
      const rect = heroCardContainer.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      // Rotation limits (max 12 deg)
      const rotateX = ((y - centerY) / centerY) * -12;
      const rotateY = ((x - centerX) / centerX) * 12;

      // Sub-layer offsets for parallax effect
      const transTextX = ((x - centerX) / centerX) * 8;
      const transTextY = ((y - centerY) / centerY) * 8;
      const transShimmerX = ((x - centerX) / centerX) * 15;
      const transShimmerY = ((y - centerY) / centerY) * 15;

      window.gsap.to(heroCard, {
        rotateX: rotateX,
        rotateY: rotateY,
        scale: 1.03,
        boxShadow: "0 35px 60px -15px rgba(183, 110, 121, 0.25)",
        duration: 0.4,
        ease: "power2.out",
        overwrite: "auto"
      });

      const shimmer = heroCard.querySelector(".card-shimmer");
      const placeholder = heroCard.querySelector(".photo-placeholder");

      if (shimmer) {
        window.gsap.to(shimmer, { x: transShimmerX, y: transShimmerY, duration: 0.4, ease: "power2.out" });
      }
      if (placeholder) {
        window.gsap.to(placeholder, { x: transTextX, y: transTextY, duration: 0.4, ease: "power2.out" });
      }
    });

    heroCardContainer.addEventListener("mouseleave", () => {
      window.gsap.to(heroCard, {
        rotateX: 0,
        rotateY: 0,
        scale: 1,
        boxShadow: "0 20px 40px -15px rgba(44, 37, 35, 0.08)",
        duration: 0.8,
        ease: "power3.out",
        overwrite: "auto"
      });

      const shimmer = heroCard.querySelector(".card-shimmer");
      const placeholder = heroCard.querySelector(".photo-placeholder");

      if (shimmer) {
        window.gsap.to(shimmer, { x: 0, y: 0, duration: 0.8, ease: "power3.out" });
      }
      if (placeholder) {
        window.gsap.to(placeholder, { x: 0, y: 0, duration: 0.8, ease: "power3.out" });
      }
    });
  }

  // Page 2: 3D tilt for Scrapbook polaroid cards
  document.querySelectorAll('.scrapbook-polaroid[data-tilt="true"]').forEach(card => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      // Rotation limits (max 6 deg for page 2)
      const rotateX = ((y - centerY) / centerY) * -6;
      const rotateY = ((x - centerX) / centerX) * 6;

      window.gsap.to(card, {
        rotateX: rotateX,
        rotateY: rotateY,
        scale: 1.02,
        boxShadow: "0 25px 50px -12px rgba(183, 110, 121, 0.15)",
        duration: 0.3,
        ease: "power1.out",
        overwrite: "auto"
      });

      const shimmer = card.querySelector(".card-shimmer");
      if (shimmer) {
        window.gsap.to(shimmer, {
          x: ((x - centerX) / centerX) * 8,
          y: ((y - centerY) / centerY) * 8,
          duration: 0.3,
          ease: "power1.out"
        });
      }
    });

    card.addEventListener("mouseleave", () => {
      window.gsap.to(card, {
        rotateX: 0,
        rotateY: 0,
        scale: 1,
        boxShadow: "0 10px 25px -5px rgba(44, 37, 35, 0.04)",
        duration: 0.5,
        ease: "power2.out",
        overwrite: "auto"
      });

      const shimmer = card.querySelector(".card-shimmer");
      if (shimmer) {
        window.gsap.to(shimmer, { x: 0, y: 0, duration: 0.5, ease: "power2.out" });
      }
    });
  });


  // ================= 3. MEMORIES SCROLL TRIGGER ANIMATIONS =================
  let scrollTriggersList = [];

  function setupTimelineScrollTriggers() {
    // Clear any previous active triggers
    killTimelineScrollTriggers();

    if (!window.ScrollTrigger || !window.gsap) return;
    if (!scrollTimelineWrapper) return;

    // Fade/scale in each card dynamically as they scroll into view
    scrapbookItems.forEach((item, index) => {
      const card = item.querySelector(".scrapbook-polaroid");
      if (!card) return;

      // Set initial states
      window.gsap.set(card, { opacity: 0, y: 40, scale: 0.9 });

      const trigger = window.ScrollTrigger.create({
        trigger: item,
        start: "top 90%",
        end: "bottom 10%",
        toggleActions: "play none none reverse",
        onEnter: () => {
          window.gsap.to(card, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.8,
            ease: "back.out(1.1)",
            delay: (index % 3) * 0.15 // cascade stagger effect for columns
          });
        },
        onLeaveBack: () => {
          window.gsap.to(card, {
            opacity: 0,
            y: 40,
            scale: 0.9,
            duration: 0.5,
            ease: "power2.in"
          });
        }
      });

      scrollTriggersList.push(trigger);
    });
  }

  function killTimelineScrollTriggers() {
    scrollTriggersList.forEach(trigger => trigger.kill());
    scrollTriggersList = [];
    if (window.ScrollTrigger) {
      window.ScrollTrigger.refresh();
    }
  }


  // ================= 4. RSVP & VOICE WISHES FORM LOGIC =================

  // Swapping visible inputs based on attendance selection
  function toggleFields(state) {
    if (state === "yes") {
      if (toggleAttending) toggleAttending.classList.add("active");
      if (toggleAbsent) toggleAbsent.classList.remove("active");
      
      if (groupGuests) groupGuests.classList.remove("hidden");
      if (groupPlate) groupPlate.classList.remove("hidden");
      if (groupRecorder) groupRecorder.classList.add("hidden");
      
      if (labelMessage) labelMessage.textContent = "Optional message to Mum";
      if (textareaMessage) textareaMessage.placeholder = "Leave a sweet word...";
      if (submitBtnText) submitBtnText.textContent = "Submit RSVP";
      
      // Stop and reset audio recording if active
      resetRecorderState();
    } else {
      if (toggleAttending) toggleAttending.classList.remove("active");
      if (toggleAbsent) toggleAbsent.classList.add("active");
      
      if (groupGuests) groupGuests.classList.add("hidden");
      if (groupPlate) groupPlate.classList.add("hidden");
      if (groupRecorder) groupRecorder.classList.remove("hidden");
      
      if (labelMessage) labelMessage.textContent = "Optional written wish";
      if (textareaMessage) textareaMessage.placeholder = "Add a brief note alongside your voice wish...";
      if (submitBtnText) submitBtnText.textContent = "Save & Send Wish";
      
      // Trigger media recording capabilities checks
      checkMicrophoneCapabilities();
    }
  }

  function setAttendance(state) {
    if (state === attendanceState) return;
    
    const isFirstClick = (attendanceState === null);
    attendanceState = state;

    if (isFirstClick) {
      // First click: configure correct fields, show the form, and animate it sliding up
      toggleFields(state);
      if (inviteForm) inviteForm.classList.remove("hidden");
      
      if (inviteForm) {
        window.gsap.fromTo(
          inviteForm,
          { opacity: 0, y: 35 },
          { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }
        );
      }
    } else {
      // Switching options: perform a smooth cross-fade animation between inputs
      if (formFieldsWrapper) {
        window.gsap.to(formFieldsWrapper, {
          opacity: 0,
          y: 10,
          duration: 0.25,
          onComplete: () => {
            toggleFields(state);
            window.gsap.to(formFieldsWrapper, {
              opacity: 1,
              y: 0,
              duration: 0.4,
              ease: "power2.out"
            });
          }
        });
      }
    }

    if (window.ScrollTrigger) {
      // Small delay to let heights calculate before recalculating scroll indices
      setTimeout(() => {
        window.ScrollTrigger.refresh();
      }, 100);
    }
  }

  if (toggleAttending && toggleAbsent) {
    toggleAttending.addEventListener("click", () => setAttendance("yes"));
    toggleAbsent.addEventListener("click", () => setAttendance("no"));
  }

  // Check Mic Context
  function checkMicrophoneCapabilities() {
    const isSecure = window.isSecureContext;
    const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    if (!isSecure || !hasMediaDevices) {
      // Show warning banner
      if (voiceFallbackWarn) voiceFallbackWarn.classList.remove("hidden");
      if (btnRecordMic) {
        btnRecordMic.disabled = true;
        btnRecordMic.classList.add("opacity-50");
      }
      if (voiceTimerLabel) voiceTimerLabel.textContent = "Recording unavailable offline";
    } else {
      if (voiceFallbackWarn) voiceFallbackWarn.classList.add("hidden");
      if (btnRecordMic) {
        btnRecordMic.disabled = false;
        btnRecordMic.classList.remove("opacity-50");
      }
    }
  }

  // --- Voice Wishes Recorder implementation ---
  
  function updateTimerUI(secs) {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    if (voiceTimerDisplay) voiceTimerDisplay.textContent = `${mins}:${remainingSecs.toString().padStart(2, "0")}`;
  }

  function startTimer() {
    clearInterval(timerInterval);
    timerSeconds = 0;
    updateTimerUI(timerSeconds);
    timerInterval = setInterval(() => {
      timerSeconds++;
      updateTimerUI(timerSeconds);
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timerInterval);
  }

  async function startRecording() {
    try {
      audioChunks = [];
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      let options = { mimeType: "audio/webm" };
      try {
        mediaRecorder = new MediaRecorder(stream, options);
      } catch (e) {
        mediaRecorder = new MediaRecorder(stream);
      }

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        audioBlob = new Blob(audioChunks, { type: "audio/webm" });
        const audioUrl = URL.createObjectURL(audioBlob);
        
        // Setup preview audio element
        audioPreview = new Audio(audioUrl);
        audioPreview.onended = () => {
          setRecorderUI("finished");
        };

        setRecorderUI("finished");
      };

      mediaRecorder.start();
      setRecorderUI("recording");
      startTimer();
    } catch (err) {
      console.error("Microphone Access Blocked:", err);
      alert("Could not access your microphone. Please verify browser settings & microphone permission grants.");
      resetRecorderState();
    }
  }

  function stopRecording() {
    if (mediaRecorder) {
      try {
        if (mediaRecorder.state === "recording") {
          mediaRecorder.stop();
        }
      } catch (e) {
        console.error("Error stopping media recorder:", e);
      }
      stopTimer();
      
      // Stop media tracks
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
      }
    }
  }

  function playRecording() {
    if (audioPreview) {
      audioPreview.play();
      setRecorderUI("playing");
    }
  }

  function pauseRecording() {
    if (audioPreview) {
      audioPreview.pause();
      setRecorderUI("finished");
    }
  }

  function resetRecorderState() {
    // Stop streams
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
    }
    // Stop playbacks
    if (audioPreview) {
      audioPreview.pause();
      audioPreview = null;
    }
    stopTimer();
    audioBlob = null;
    timerSeconds = 0;
    
    setRecorderUI("idle");
    updateTimerUI(0);
  }

  // Set visual states for the recorder module
  function setRecorderUI(status) {
    // Hide all action buttons first
    if (btnRecordMic) btnRecordMic.classList.add("hidden");
    if (btnRecordStop) btnRecordStop.classList.add("hidden");
    if (btnRecordPlay) btnRecordPlay.classList.add("hidden");
    if (btnRecordPause) btnRecordPause.classList.add("hidden");

    // Hide pulsing rings
    if (pulseRing1) pulseRing1.classList.add("hidden");
    if (pulseRing2) pulseRing2.classList.add("hidden");

    // Hide control bar
    if (voiceControlBar) voiceControlBar.classList.add("hidden");

    if (status === "idle") {
      if (btnRecordMic) btnRecordMic.classList.remove("hidden");
      if (voiceStatusTitle) voiceStatusTitle.textContent = "Record a Heartfelt Voice Note";
      if (voiceTimerLabel) voiceTimerLabel.textContent = "Ready to record";
    } 
    else if (status === "recording") {
      if (btnRecordStop) btnRecordStop.classList.remove("hidden");
      if (pulseRing1) pulseRing1.classList.remove("hidden");
      if (pulseRing2) pulseRing2.classList.remove("hidden");
      if (voiceStatusTitle) voiceStatusTitle.textContent = "Recording Your Message...";
      if (voiceTimerLabel) voiceTimerLabel.textContent = "Recording in progress";
    } 
    else if (status === "finished") {
      if (btnRecordPlay) btnRecordPlay.classList.remove("hidden");
      if (voiceControlBar) voiceControlBar.classList.remove("hidden");
      if (voiceStatusTitle) voiceStatusTitle.textContent = "Your Message is Ready";
      if (voiceTimerLabel) voiceTimerLabel.textContent = "Duration";
    } 
    else if (status === "playing") {
      if (btnRecordPause) btnRecordPause.classList.remove("hidden");
      if (voiceControlBar) voiceControlBar.classList.remove("hidden");
      if (voiceStatusTitle) voiceStatusTitle.textContent = "Playing Back Wish";
      if (voiceTimerLabel) voiceTimerLabel.textContent = "Listening";
    }
  }

  // Voice Event Bindings
  if (btnRecordMic) btnRecordMic.addEventListener("click", startRecording);
  if (btnRecordStop) btnRecordStop.addEventListener("click", stopRecording);
  if (btnRecordPlay) btnRecordPlay.addEventListener("click", playRecording);
  if (btnRecordPause) btnRecordPause.addEventListener("click", pauseRecording);
  if (btnRecordReset) btnRecordReset.addEventListener("click", resetRecorderState);


  // --- Form submission handles ---
  
  if (inviteForm) {
    inviteForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      
      const nameVal = inputName ? inputName.value.trim() : "";
      if (!nameVal) {
        alert("Please fill in your name.");
        return;
      }

      if (attendanceState === "no" && !audioBlob) {
        alert("Please record a voice wish before submitting, or switch to 'Yes, I can come!' to attend.");
        return;
      }

    isSubmitting = true;
    btnRsvpSubmit.disabled = true;
    
    if (attendanceState === "yes") {
      submitBtnText.textContent = "Processing response...";
    } else {
      submitBtnText.textContent = "Uploading wish note...";
    }

    try {
      let response = null;
      if (attendanceState === "yes") {
        const carPlateVal = inputPlate ? inputPlate.value.trim() : "";
        response = await apiSubmitRSVP({
          name: nameVal,
          guests: parseInt(selectGuests.value, 10),
          carPlate: carPlateVal,
          message: textareaMessage.value,
        });
      } else {
        response = await apiSubmitVoiceWish({
          name: nameVal,
          message: textareaMessage.value,
          audioBlob: audioBlob,
        });
      }

      if (response && response.success) {
        rsvpSuccessMessage.textContent = response.message;
        
        // Switch cards
        rsvpFormCard.classList.add("hidden");
        rsvpSuccessCard.classList.remove("hidden");
      }
    } catch (err) {
      console.error(err);
      alert("Something went wrong while submitting. Please try again.");
    } finally {
      isSubmitting = false;
      if (btnRsvpSubmit) btnRsvpSubmit.disabled = false;
      if (submitBtnText) submitBtnText.textContent = attendanceState === "yes" ? "Submit RSVP" : "Save & Send Wish";
    }
  });
}

  // Reset to submit another response
  if (btnRsvpAnother) {
    btnRsvpAnother.addEventListener("click", () => {
      // Reset fields
      if (inputName) inputName.value = "";
      if (selectGuests) selectGuests.value = "1";
      if (inputPlate) inputPlate.value = "";
      if (textareaMessage) textareaMessage.value = "";
      
      resetRecorderState();
      
      // Switch cards back
      if (rsvpSuccessCard) rsvpSuccessCard.classList.add("hidden");
      if (rsvpFormCard) rsvpFormCard.classList.remove("hidden");
      
      // Hide the input fields form and deactivate buttons for clean start
      if (inviteForm) inviteForm.classList.add("hidden");
      if (toggleAttending) toggleAttending.classList.remove("active");
      if (toggleAbsent) toggleAbsent.classList.remove("active");
      attendanceState = null;
      
      if (window.ScrollTrigger) {
        window.ScrollTrigger.refresh();
      }
    });
  }

  // Calendar Alert Placeholder
  if (btnAddCalendar) {
    btnAddCalendar.addEventListener("click", (e) => {
      e.preventDefault();
      alert("Calendar slot placeholder - will be connected later!");
    });
  }


  // ================= 5. STARTUP & CLEANUP SYSTEM =================

  // Init App Scene
  const isIndexPage = !!document.getElementById("intro-scene");
  if (isIndexPage) {
    const urlParams = new URLSearchParams(window.location.search);
    const targetSceneFromUrl = urlParams.get("scene");

    if (targetSceneFromUrl === "2") {
      const balloonOverlay = document.getElementById("balloon-overlay");
      if (balloonOverlay) balloonOverlay.style.display = "none";

      const header = document.querySelector(".header-nav");
      const main = document.querySelector(".main-container");
      const footer = document.querySelector(".global-footer");
      window.gsap.set([header, main, footer], { opacity: 1, visibility: "visible" });

      if (scenes[1]) scenes[1].classList.remove("active-scene");
      if (scenes[2]) {
        scenes[2].classList.add("active-scene");
        currentScene = 2;
        playEntranceAnimation(2);
      }
    } else {
      runBalloonRevealSequence();
    }
  } else {
    // RSVP Page or other sub-pages
    const header = document.querySelector(".header-nav");
    const main = document.querySelector(".main-container");
    const footer = document.querySelector(".global-footer");
    window.gsap.set([header, main, footer], { opacity: 1, visibility: "visible" });
  }

  // Handle window unload
  window.addEventListener("beforeunload", () => {
    killTimelineScrollTriggers();
    resetRecorderState();
  });
});
