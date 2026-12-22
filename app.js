(() => {
  const CATALOG = {
    hoodie: {
      code: "01 • LIMITED",
      title: "Heavy Hoodie",
      price: "450 MAD",
      desc: "هودي قطن ثقيل 420GSM بقصّة Boxy مريحة وتفاصيل Streetwear يومية.",
      specs: [
        "قطن 100% ثقيل (420GSM)",
        "قصّة Boxy فضفاضة مع كابيشون مزدوج",
        "طباعة عالية الجودة ما كتبهتش مع الغسيل",
        "متوفر باللون الأسود المطفي والأخضر الكاكي",
      ],
      sizes: ["S", "M", "L", "XL"],
    },
    cargo: {
      code: "02 • DROP 01",
      title: "Cargo Utility",
      price: "390 MAD",
      desc: "سروال Cargo عملي بجيوب جانبية كبيرة وخامة متينة للتحرك اليومي.",
      specs: [
        "قماش Twill متين ومقاوم للاستعمال اليومي",
        "6 جيوب Utility بسدّات محكمة",
        "لون أسود مطفي ساهل يتنسق مع أي طقم",
        "أربطة سفلية لتعديل القصّة على الحذاء",
      ],
      sizes: ["S", "M", "L", "XL"],
    },
    cap: {
      code: "03 • CORE",
      title: "Studio Cap",
      price: "180 MAD",
      desc: "كاسكيت الستوديو بتطريز ثلاثي الأبعاد بارز وقياس قابل للتعديل.",
      specs: [
        "تطريز 3D بارز بجودة عالية",
        "قطن مصقول مريح للّبس الطويل",
        "حزام خلفي قابل للتعديل لجميع القياسات",
        "تهوية خفيفة وتصميم Classic Streetwear",
      ],
      sizes: ["ONE SIZE"],
    },
  };

  const installBtn = document.getElementById("installBtn");
  const shareBtn = document.getElementById("shareBtn");
  const motionBtn = document.getElementById("motionBtn");
  const statusText = document.getElementById("statusText");
  const toastEl = document.getElementById("toast");

  const modal = document.getElementById("itemModal");
  const modalCode = document.getElementById("modalCode");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");
  const modalSpecs = document.getElementById("modalSpecs");
  const modalPrice = document.getElementById("modalPrice");
  const sizeOptions = document.getElementById("sizeOptions");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const copyOrderBtn = document.getElementById("copyOrderBtn");
  const shareItemBtn = document.getElementById("shareItemBtn");

  let deferredPrompt = null;
  let toastTimer = null;
  let activeItemKey = null;
  let activeSize = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch {
      // Ignore storage errors in sandboxed iframes
    }
  }

  // 1) Service Worker registration (only on http/https top-level contexts)
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then(() => {
          if (statusText) statusText.textContent = "Offline Ready • SW Active";
        })
        .catch(() => {
          if (statusText) statusText.textContent = "PWA Preview Mode";
        });
    });
  } else if (statusText) {
    statusText.textContent = "Interactive Preview";
  }

  // 2) Install PWA prompt handling
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (!isStandalone) {
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredPrompt = event;
      if (installBtn) installBtn.hidden = false;
    });
  }

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    if (installBtn) installBtn.hidden = true;
    showToast("تم تثبيت تطبيق RISCO بنجاح");
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredPrompt) {
        showToast("استعمل قائمة المتصفح → إضافة للشاشة الرئيسية");
        return;
      }
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.hidden = true;
      if (choice.outcome === "accepted") {
        showToast("جاري تثبيت RISCO...");
      }
    });
  }

  // 3) Share helper
  async function shareContent({ title, text, url }) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url ? `${text} ${url}` : text);
      showToast("تم نسخ الرابط / النص للمشاركة");
    } catch {
      showToast("تعذّر النسخ، حاول يدويًا");
    }
  }

  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const shareUrl = /^https?:$/.test(location.protocol) ? location.href : "";
      shareContent({
        title: "RISCO — Streetwear PWA",
        text: "اكتشف كوليكسيون RISCO DROP 01 — واجهة خفيفة بحال أبليكاسيون.",
        url: shareUrl,
      });
    });
  }

  // 4) Motion toggle (pauses only background animation)
  function applyMotionState(paused) {
    document.body.dataset.motion = paused ? "paused" : "live";
    if (!motionBtn) return;
    motionBtn.setAttribute("aria-pressed", String(paused));
    const label = motionBtn.querySelector(".motion-label");
    if (label) label.textContent = paused ? "الخلفية: موقّفة" : "الخلفية: حية";
  }

  const savedMotion = safeStorageGet("risco_motion");
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let motionPaused = savedMotion ? savedMotion === "paused" : prefersReduced;
  applyMotionState(motionPaused);

  if (motionBtn) {
    motionBtn.addEventListener("click", () => {
      motionPaused = !motionPaused;
      applyMotionState(motionPaused);
      safeStorageSet("risco_motion", motionPaused ? "paused" : "live");
      showToast(motionPaused ? "تم إيقاف حركة الخلفية" : "تم تشغيل حركة الخلفية");
    });
  }

  // 5) Ambient parallax strictly on background glow layers
  window.addEventListener(
    "pointermove",
    (e) => {
      if (motionPaused) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 32;
      const ny = (e.clientY / window.innerHeight - 0.5) * 32;
      document.documentElement.style.setProperty("--px", `${nx.toFixed(1)}px`);
      document.documentElement.style.setProperty("--py", `${ny.toFixed(1)}px`);
    },
    { passive: true }
  );

  // 6) Catalog Quick-View Modal
  function openModal(itemKey) {
    const item = CATALOG[itemKey];
    if (!item || !modal) return;
    activeItemKey = itemKey;
    activeSize = item.sizes[0];

    modalCode.textContent = item.code;
    modalTitle.textContent = item.title;
    modalDesc.textContent = item.desc;
    modalPrice.textContent = item.price;

    modalSpecs.innerHTML = "";
    item.specs.forEach((spec) => {
      const li = document.createElement("li");
      li.textContent = spec;
      modalSpecs.appendChild(li);
    });

    sizeOptions.innerHTML = "";
    item.sizes.forEach((size, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = idx === 0 ? "size-pill active" : "size-pill";
      btn.textContent = size;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(idx === 0));
      btn.addEventListener("click", () => {
        activeSize = size;
        sizeOptions.querySelectorAll(".size-pill").forEach((el) => {
          const isActive = el === btn;
          el.classList.toggle("active", isActive);
          el.setAttribute("aria-checked", String(isActive));
        });
      });
      sizeOptions.appendChild(btn);
    });

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    closeModalBtn?.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    activeItemKey = null;
  }

  document.querySelectorAll(".tile[data-item]").forEach((tile) => {
    tile.addEventListener("click", () => openModal(tile.dataset.item));
    tile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openModal(tile.dataset.item);
      }
    });
  });

  if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);
  modal?.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", closeModal);
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  if (copyOrderBtn) {
    copyOrderBtn.addEventListener("click", async () => {
      if (!activeItemKey) return;
      const item = CATALOG[activeItemKey];
      const summary = `طلب RISCO DROP 01 — ${item.title} | القياس: ${activeSize} | الثمن: ${item.price}`;
      try {
        await navigator.clipboard.writeText(summary);
        showToast("تم نسخ ملخص الطلب!");
      } catch {
        showToast(summary);
      }
    });
  }

  if (shareItemBtn) {
    shareItemBtn.addEventListener("click", () => {
      if (!activeItemKey) return;
      const item = CATALOG[activeItemKey];
      shareContent({
        title: `RISCO — ${item.title}`,
        text: `${item.title} (${activeSize}) — ${item.price} من كوليكسيون RISCO DROP 01`,
        url: /^https?:$/.test(location.protocol) ? location.href : "",
      });
    });
  }
})();
