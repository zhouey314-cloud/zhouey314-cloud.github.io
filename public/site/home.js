/* Source: /script.js */
/* Static content first. Native browser APIs provide optional interaction. */
(() => {
  "use strict";
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const motionButton = document.querySelector("[data-motion-toggle]");
  let savedMotion = null;
  try {
    savedMotion = localStorage.getItem("ethan-motion");
  } catch {
    /* storage is optional */
  }
  let motionOff = reduced.matches || savedMotion === "off";
  const running = new Set();
  const animate = (element, frames, duration = 300, delay = 0) => {
    if (!element || motionOff || !element.animate) return null;
    element.getAnimations().forEach((animation) => animation.cancel());
    const animation = element.animate(frames, {
      duration,
      delay,
      easing: "cubic-bezier(.22,1,.36,1)",
    });
    running.add(animation);
    animation.finished.catch(() => {}).finally(() => running.delete(animation));
    return animation;
  };
  function setMotion() {
    motionOff = reduced.matches || savedMotion === "off";
    root.dataset.motion = motionOff ? "off" : "on";
    if (motionOff) {
      running.forEach((animation) => animation.cancel());
      resetDesk();
    }
    if (motionButton) {
      motionButton.setAttribute("aria-pressed", String(motionOff));
      motionButton.setAttribute(
        "aria-label",
        reduced.matches
          ? "动效 关：系统已开启减少动态效果"
          : motionOff
            ? "动效 关：开启动效"
            : "动效 开：关闭装饰动效",
      );
      motionButton.querySelector("[data-motion-label]").textContent = motionOff
        ? "关"
        : "开";
      motionButton.disabled = reduced.matches;
    }
  }

  const header = document.querySelector(".site-header");
  const menu = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".site-nav");
  const closeMenu = (returnFocus = false) => {
    header?.classList.remove("menu-open");
    menu?.setAttribute("aria-expanded", "false");
    if (menu) menu.lastElementChild.textContent = "＋";
    if (returnFocus) menu?.focus();
  };
  // A. Only decorative paper moves; all hit targets stay in their layout boxes.
  const desk = document.querySelector(".creator-desk");
  const decoration = document.querySelector("[data-desk-decoration]");
  let deskRect,
    pointerFrame = 0,
    pointerPosition,
    deskVisible = true;
  function resetDesk() {
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    decoration?.style.removeProperty("--desk-x");
    decoration?.style.removeProperty("--desk-y");
    decoration?.style.removeProperty("--desk-r");
  }
  function mayTilt() {
    return (
      !motionOff &&
      finePointer.matches &&
      deskVisible &&
      !document.hidden &&
      (navigator.hardwareConcurrency || 2) > 4 &&
      !navigator.connection?.saveData
    );
  }
  desk?.addEventListener("pointerenter", () => {
    deskRect = desk.getBoundingClientRect();
  });
  desk?.addEventListener("pointermove", (event) => {
    if (!mayTilt() || !deskRect) return;
    pointerPosition = { x: event.clientX, y: event.clientY };
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      if (!mayTilt()) return;
      const x = Math.max(
        -1,
        Math.min(
          1,
          ((pointerPosition.x - deskRect.left) / deskRect.width) * 2 - 1,
        ),
      );
      const y = Math.max(
        -1,
        Math.min(
          1,
          ((pointerPosition.y - deskRect.top) / deskRect.height) * 2 - 1,
        ),
      );
      decoration.style.setProperty("--desk-x", `${x * 5}px`);
      decoration.style.setProperty("--desk-y", `${y * 5}px`);
      decoration.style.setProperty("--desk-r", `${x * 1.5}deg`);
    });
  });
  desk?.addEventListener("pointerleave", resetDesk);
  window.addEventListener(
    "resize",
    () => {
      deskRect = null;
      resetDesk();
    },
    { passive: true },
  );
  window.addEventListener(
    "scroll",
    () => {
      deskRect = null;
      resetDesk();
    },
    { passive: true },
  );
  finePointer.addEventListener("change", resetDesk);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      resetDesk();
      running.forEach((animation) => animation.finish());
    }
  });
  if (desk && "IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      deskVisible = entries[0].isIntersecting;
      if (!deskVisible) resetDesk();
    }).observe(desk);
  }
  const deskTabs = [...document.querySelectorAll("[data-desk]")];
  function selectDesk(tab, focus = false) {
    deskTabs.forEach((item) => {
      const selected = item === tab;
      item.setAttribute("aria-selected", String(selected));
      item.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(item.getAttribute("aria-controls"));
      panel.getAnimations().forEach((animation) => animation.cancel());
      panel.hidden = !selected;
    });
    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    animate(panel, [
      { opacity: 0.65, transform: "translateY(8px)" },
      { opacity: 1, transform: "translateY(0)" },
    ]);
    if (focus) tab.focus();
  }
  deskTabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectDesk(tab));
    tab.addEventListener("keydown", (event) => {
      const next =
        event.key === "ArrowRight"
          ? (i + 1) % deskTabs.length
          : event.key === "ArrowLeft"
            ? (i + deskTabs.length - 1) % deskTabs.length
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? deskTabs.length - 1
                : null;
      if (next !== null) {
        event.preventDefault();
        selectDesk(deskTabs[next], true);
      }
    });
  });

  // Legacy cached pages retain their native viewer. New roots have one React owner.
  if (!document.querySelector("[data-ui-lightbox]")) {
  // B. A native modal makes the document inert and contains keyboard focus.
  const viewer = document.querySelector("[data-viewer]");
  let opener,
    closing = false,
    previousOverflow = "";
  document.querySelectorAll("[data-preview]").forEach((button) =>
    button.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!viewer?.showModal) {
        location.href = button.dataset.preview;
        return;
      }
      event.preventDefault();
      opener = button;
      closing = false;
      const image = viewer.querySelector("[data-viewer-image]");
      image.src = button.dataset.preview;
      image.alt = button.dataset.title + " — " + button.dataset.caption;
      viewer.querySelector("#viewer-title").textContent = button.dataset.title;
      viewer.querySelector("[data-viewer-caption]").textContent =
        button.dataset.caption;
      viewer.querySelector("[data-viewer-original]").href =
        button.dataset.preview;
      viewer.querySelector("[data-viewer-case]").href = button.dataset.case;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      viewer.showModal();
      viewer.scrollTop = 0;
      viewer
        .querySelector("[data-viewer-close]")
        .focus({ preventScroll: true });
      animate(
        viewer,
        [
          { opacity: 0, transform: "translateY(10px) scale(.99)" },
          { opacity: 1, transform: "translateY(0) scale(1)" },
        ],
        280,
      );
    }),
  );
  async function closeViewer() {
    if (!viewer?.open || closing) return;
    closing = true;
    const animation = animate(
      viewer,
      [
        { opacity: 1, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(6px)" },
      ],
      240,
    );
    if (animation) await animation.finished.catch(() => {});
    viewer.close();
  }
  viewer
    ?.querySelector("[data-viewer-close]")
    .addEventListener("click", closeViewer);
  viewer?.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeViewer();
  });
  viewer?.addEventListener("click", (event) => {
    if (event.target !== viewer) return;
    const rect = viewer.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      closeViewer();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || !viewer?.open) return;
    const targets = [
      ...viewer.querySelectorAll("button:not([disabled]), a[href]"),
    ].filter((element) => element.getClientRects().length);
    const first = targets[0],
      last = targets[targets.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!viewer.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  });
  viewer?.addEventListener("close", () => {
    document.body.style.overflow = previousOverflow;
    closing = false;
    opener?.focus({ preventScroll: true });
  });

  }

  // C. Public example frames; never a simulated network/model execution.
  const story = document.querySelector("[data-story]");
  const steps = [...document.querySelectorAll("[data-story-step]")];
  const stage = document.querySelector("[data-story-preview]");
  const storyButtons = [...document.querySelectorAll("[data-story-select]")];
  let selectedStep = -1;
  function selectStory(index) {
    if (!stage || index === selectedStep) return;
    selectedStep = index;
    steps.forEach((step, i) =>
      step.classList.toggle("is-current", index === i),
    );
    storyButtons.forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(Number(button.dataset.storySelect) === index),
      ),
    );
    stage.replaceChildren(
      steps[index].querySelector(".story-document").cloneNode(true),
    );
    animate(
      stage,
      [
        { opacity: 0.7, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      300,
    );
  }
  if (story && stage && steps.length) {
    story.classList.add("story-enhanced");
    selectStory(0);
    storyButtons.forEach((button) =>
      button.addEventListener("click", () => {
        const index = Number(button.dataset.storySelect);
        steps[index].scrollIntoView({ behavior: "instant", block: "center" });
        selectStory(index);
      }),
    );
    if ("IntersectionObserver" in window) {
      let observer;
      const observeStory = () => {
        observer?.disconnect();
        observer = new IntersectionObserver(
          (entries) => {
            const visible = entries.filter((entry) => entry.isIntersecting);
            if (visible.length)
              selectStory(steps.indexOf(visible[visible.length - 1].target));
          },
          {
            rootMargin: `-${Math.round(innerHeight * 0.28)}px 0px -${Math.round(innerHeight * 0.4)}px 0px`,
            threshold: 0,
          },
        );
        steps.forEach((step) => observer.observe(step));
      };
      observeStory();
      window.addEventListener("resize", observeStory, { passive: true });
    }
  }

  // Do not bind legacy handlers inside React-owned archive controls.
  if (!document.querySelector("[data-ui=archive]")) {
  // Archive filters enhance a complete server-readable list.
  const filters = [...document.querySelectorAll("[data-filter]")];
  const projects = [...document.querySelectorAll("[data-category]")];
  filters.forEach((button) =>
    button.addEventListener("click", () => {
      const category = button.dataset.filter;
      filters.forEach((item) =>
        item.setAttribute("aria-pressed", String(item === button)),
      );
      let count = 0;
      projects.forEach((project) => {
        project.hidden =
          category !== "all" && project.dataset.category !== category;
        if (!project.hidden) count++;
      });
      const result = document.querySelector("[data-filter-result]");
      if (result) result.textContent = `显示 ${count} 个项目`;
    }),
  );

  }

  if ("IntersectionObserver" in window) {
    const sections = [
      ...document.querySelectorAll("main > section[id]"),
    ].filter((section) =>
      ["top", "practice", "work", "writing", "about", "contact"].includes(section.id),
    );
    let navObserver;
    const observeNavigation = () => {
      navObserver?.disconnect();
      navObserver = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            nav?.querySelectorAll("a").forEach((link) => {
              if (link.hash === "#" + entry.target.id)
                link.setAttribute("aria-current", "location");
              else link.removeAttribute("aria-current");
            });
          }),
        {
          rootMargin: `-${Math.round(innerHeight * 0.15)}px 0px -${Math.round(innerHeight * 0.6)}px 0px`,
          threshold: 0,
        },
      );
      sections.forEach((section) => navObserver.observe(section));
    };
    if (!document.body.classList.contains("portfolio-home")) {
      observeNavigation();
      window.addEventListener("resize", observeNavigation, { passive: true });
    }
    const reveal = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          // Content is visible before, during and after animation, even after script failure.
          animate(
            entry.target,
            [
              { opacity: 0.8, transform: "translateY(12px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            360,
          );
          reveal.unobserve(entry.target);
        }),
      { threshold: 0.06 },
    );
    document
      .querySelectorAll("[data-reveal]")
      .forEach((element) => reveal.observe(element));
  }
  motionButton?.addEventListener("click", () => {
    savedMotion = motionOff ? "on" : "off";
    try {
      localStorage.setItem("ethan-motion", savedMotion);
    } catch {
      /* optional */
    }
    setMotion();
  });
  reduced.addEventListener("change", setMotion);
  setMotion();
  root.classList.add("enhanced");
  [
    ".brand",
    ".intro-label",
    ".hero h1",
    ".field-intro",
    ".hero-intro",
    ".hero-actions",
    ".desk-stage",
  ].forEach((selector, i) => {
    animate(
      document.querySelector(selector),
      [
        { opacity: 0.8, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      500,
      i * 60,
    );
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      running.forEach((animation) => animation.finish());
      resetDesk();
      closeMenu();
    }
  });
})();

;

/* Source: /home.js */
/* Native scrolling owns the page. Only small visual states follow it. */
(() => {
  const header = document.querySelector('.site-header');
  const progress = document.querySelector('[data-reading-progress]');
  const sections = [...document.querySelectorAll('section[data-chapter]')];
  const selectedProjects = document.getElementById('selected-projects');
  const garden = document.getElementById('top');
  let frame = 0;
  function update() {
    frame = 0;
    const extent = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${extent > 0 ? scrollY / extent : 0})`;
    // Native anchors stop below scroll-padding. Use that same reading line for
    // the active chapter, rather than the old 54px point above the destination.
    const readingLine = Math.max(header?.getBoundingClientRect().bottom || 0, parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 8;
    const section = sections.find(s => { const r = s.getBoundingClientRect(); return r.top <= readingLine && r.bottom > readingLine; }) || sections[0];
    const onPaper = ['work', 'engineering', 'about', 'showreel'].includes(section?.dataset.chapter);
    header?.classList.toggle('is-on-paper', onPaper);
    header?.classList.toggle('is-outside-garden', garden.getBoundingClientRect().bottom <= readingLine);
    if (section) document.documentElement.dataset.chapter = section.dataset.chapter;
    const currentId = section?.id === 'work' && selectedProjects?.getBoundingClientRect().top <= readingLine ? 'selected-projects' : section?.id;
    header?.querySelectorAll('.site-nav a[href^="#"]').forEach(a => {
      if (a.hash === '#' + currentId) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  const request = () => { if (!frame) frame = requestAnimationFrame(update); };
  addEventListener('scroll', request, { passive: true }); addEventListener('resize', request, { passive: true });
  addEventListener('pageshow', request); addEventListener('hashchange', request); update();
  // The native fragment scroll is correct only when it is instant: smooth
  // scrolling to #contact is cancelled, so the garden stays on screen. Force
  // the instant path for this one target; scroll-margin still clears the header.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href="#contact"]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    document.documentElement.style.scrollBehavior = 'auto';
    setTimeout(() => { document.documentElement.style.scrollBehavior = ''; });
  }, true);
  const revealContact = () => {
    if (location.hash !== '#contact') return;
    document.getElementById('contact')?.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  if (location.hash === '#contact') {
    revealContact();
    addEventListener('load', revealContact, { once: true });
    addEventListener('pageshow', revealContact);
  }
  addEventListener('hashchange', revealContact);
  const copy = document.querySelector('[data-copy-email]');
  const feedback = document.querySelector('[data-copy-feedback]');
  copy?.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('unavailable');
      await navigator.clipboard.writeText(document.querySelector('.email-row a').textContent.trim());
      feedback.textContent = '邮箱已复制，可以粘贴到你的邮件应用。';
    } catch {
      feedback.textContent = '可长按或选中邮箱地址复制，也可以点击地址直接发邮件。';
    }
  });
})();

;

/* Source: /garden-ui.js */
/* Native controls for the garden's project window and long-form case reading. */
(() => {
  'use strict';
  const motionAllowed = () => document.documentElement.dataset.motion === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const windowCard = document.querySelector('[data-hero-projects]');
  if (windowCard) {
    const stage = windowCard.querySelector('[data-hero-stage]');
    const buttons = [...windowCard.querySelectorAll('[data-hero-select]')];
    function select(button) {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const template = windowCard.querySelector(`[data-hero-template="${button.dataset.heroSelect}"]`);
      if (!template) return;
      stage.getAnimations().forEach(animation => animation.cancel());
      stage.replaceChildren(template.content.cloneNode(true));
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      windowCard.querySelector('[data-hero-number]').textContent = String(buttons.indexOf(button) + 1).padStart(2, '0');
      windowCard.querySelector('[data-hero-status]').textContent = button.getAttribute('aria-label');
      if (motionAllowed()) stage.animate([{opacity: .35, transform: 'translateY(5px)'}, {opacity: 1, transform: 'translateY(0)'}], {duration: 240, easing: 'ease-out'});
    }
    buttons.forEach(button => button.addEventListener('click', () => select(button)));
    windowCard.querySelector('.hero-project-switches').addEventListener('keydown', event => {
      if (!buttons.includes(event.target) || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = buttons.indexOf(event.target);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus(); select(buttons[next]);
    });
    new MutationObserver(() => { if (!motionAllowed()) stage.getAnimations().forEach(a => a.cancel()); }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-motion']});
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', event => { if (event.matches) stage.getAnimations().forEach(a => a.cancel()); });
  }

  const toc = document.querySelector('.case-toc');
  if (!toc) return;
  const links = [...toc.querySelectorAll('a[href^="#"]')];
  const chapters = links.map(link => document.getElementById(link.hash.slice(1)));
  const percent = toc.querySelector('[data-case-percent]');
  const progress = toc.querySelector('[data-case-progress]');
  let pending = 0;
  function update() {
    pending = 0;
    let current = 0;
    chapters.forEach((section, index) => { if (section && section.getBoundingClientRect().top <= 190) current = index; });
    links.forEach((link, index) => { if (index === current) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current'); });
    const extent = document.documentElement.scrollHeight - innerHeight;
    const value = extent > 0 ? Math.max(0, Math.min(1, scrollY / extent)) : 1;
    if (percent) percent.textContent = Math.round(value * 100) + '%';
    if (progress) progress.style.transform = `scaleX(${value})`;
  }
  const request = () => { if (!pending) pending = requestAnimationFrame(update); };
  addEventListener('scroll', request, {passive: true});
  addEventListener('resize', request, {passive: true});
  addEventListener('pageshow', request);
  update();
})();

;

/* Source: /showreel.js */
(() => {
  const section = document.getElementById('showreel');
  if (!section) return;

  const frame = section.querySelector('[data-showreel-frame]');
  const status = section.querySelector('[data-showreel-status]');
  const replay = section.querySelector('[data-showreel-replay]');
  const direct = section.querySelector('[data-showreel-direct]');
  const coverPlay = frame.querySelector('[data-showreel-play="landscape"]');
  const edits = Array.from(section.querySelectorAll('[data-showreel-edit]'));
  let player;
  let selected;
  let attempt = 0;

  function select(link) {
    selected = link;
    direct.href = link.href;
    for (const edit of edits) {
      if (edit === link) edit.setAttribute('aria-current', 'true');
      else edit.removeAttribute('aria-current');
    }
  }

  function showControls() {
    const wasCovered = player.hidden;
    frame.dataset.layout = selected.dataset.showreelEdit;
    frame.dataset.playing = 'true';
    player.hidden = false;
    if (wasCovered && (document.activeElement === coverPlay || document.activeElement === selected)) {
      player.focus({ preventScroll: true });
    }
  }

  function restoreCover() {
    if (!player.isConnected) return;
    ++attempt;
    const hadFocus = document.activeElement === player;
    player.pause();
    player.remove();
    player.removeAttribute('src');
    player.load();
    frame.dataset.layout = 'landscape';
    delete frame.dataset.playing;
    replay.hidden = true;
    status.textContent = '短片未能在此加载。可重试，或使用“直接打开视频”。';
    if (hadFocus) coverPlay.focus({ preventScroll: true });
  }

  function play(link) {
    const request = ++attempt;
    if (!player) {
      player = document.createElement('video');
      player.controls = true;
      player.playsInline = true;
      player.preload = 'none';
      player.tabIndex = 0;
      player.addEventListener('error', restoreCover);
      player.addEventListener('playing', () => {
        if (!player.isConnected) return;
        showControls();
        replay.hidden = true;
        status.textContent = '';
      });
      player.addEventListener('ended', () => {
        if (!player.isConnected || !player.ended) return;
        replay.hidden = false;
        status.textContent = '看完还可以在工作台试问客服电话。示例资料只给了营业时间，我让工具在这种情况下提示证据不足。';
      });
      player.addEventListener('seeked', () => {
        if (player.ended || replay.hidden) return;
        replay.hidden = true;
        status.textContent = '';
      });
    }

    if (selected !== link || !player.isConnected) {
      player.pause();
      replay.hidden = true;
      select(link);
      player.setAttribute('aria-label', '个人作品短片，' + link.textContent.trim());
      player.poster = link.dataset.poster;
      const track = document.createElement('track');
      track.kind = 'captions';
      track.label = '中文画面与声音说明';
      track.srclang = 'zh';
      track.src = link.dataset.captions;
      player.replaceChildren(track);
      if (!player.isConnected) {
        player.hidden = true;
        frame.append(player);
      } else {
        frame.dataset.layout = link.dataset.showreelEdit;
      }
      status.textContent = '正在载入短片…';
      player.src = link.href;
    }

    player.play().catch(error => {
      if (request !== attempt || !player.isConnected) return;
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        showControls();
        status.textContent = '可使用播放器的播放键观看。';
      } else {
        restoreCover();
      }
    });
  }

  replay.addEventListener('click', () => {
    player.focus({ preventScroll: true });
    player.currentTime = 0;
    play(selected);
  });

  section.addEventListener('click', event => {
    const link = event.target.closest('a[data-showreel-play], a[data-showreel-edit]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const edit = edits.find(item => item.dataset.showreelEdit === (link.dataset.showreelPlay || link.dataset.showreelEdit));
    if (!edit) return;
    event.preventDefault();
    play(edit);
  });

  document.addEventListener('play', event => {
    const active = event.target;
    if (!(active instanceof HTMLVideoElement) || active.paused) return;
    for (const other of document.querySelectorAll('video')) {
      if (other !== active && !other.paused) other.pause();
    }
  }, true);
  window.addEventListener('pagehide', () => {
    for (const video of document.querySelectorAll('video')) video.pause();
  });

  select(edits.find(link => link.dataset.showreelEdit === 'landscape'));
})();

;
