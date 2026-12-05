// Front-page news: a window of events in focus (two by default) that slides
// down the list one event at a time, with a vertical timeline of dates as the
// index. An invisible element's CSS animation is the timer: when it ends, the
// window moves one event older, rewinding to the newest after the oldest.
// Hover, keyboard focus, a hidden browser tab or scrolling it off-screen
// pause it.
(() => {
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const initializeNews = (root) => {
    const tabs = Array.from(root.querySelectorAll(".home-news__tab"));
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));
    const viewport = root.querySelector(".home-news__viewport");
    const track = root.querySelector(".home-news__track");
    const highlight = root.querySelector(".home-news__window");
    const bar = root.querySelector(".home-news__progress-bar");
    const visible = Math.min(Math.max(Number.parseInt(root.dataset.perPage || "1", 10) || 1, 1), tabs.length);
    const lastStart = tabs.length - visible;

    if (tabs.length === 0 || !viewport || !track || panels.some((panel) => !panel)) return;

    let start = 0;
    let focused = false;
    let offscreen = false;
    let panelHeight = 0;
    let gap = 0;

    const autoplay = () => lastStart > 0 && !motionQuery.matches;

    const updatePaused = () => {
      root.classList.toggle("is-paused", focused || offscreen || document.hidden);
    };

    // Restart the progress animation from zero
    const restartProgress = () => {
      root.classList.remove("is-rolling");
      if (bar) void bar.offsetWidth;
      root.classList.toggle("is-rolling", autoplay());
    };

    // Every panel takes the tallest panel's height, so each step moves the
    // track by the same distance and the box never changes height
    const measure = () => {
      panels.forEach((panel) => {
        panel.style.height = "";
      });
      panelHeight = Math.max(...panels.map((panel) => panel.offsetHeight));
      gap = Number.parseFloat(getComputedStyle(track).rowGap) || 0;
      panels.forEach((panel) => {
        panel.style.height = `${panelHeight}px`;
      });
      // The viewport's padding is its bleed around the panels
      const style = getComputedStyle(viewport);
      const bleed = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
      viewport.style.height = `${visible * panelHeight + (visible - 1) * gap + bleed}px`;
      position();
    };

    const position = () => {
      track.style.transform = `translateY(${-start * (panelHeight + gap)}px)`;
      if (highlight) {
        const first = tabs[start];
        const last = tabs[start + visible - 1];
        highlight.style.top = `${first.offsetTop}px`;
        highlight.style.height = `${last.offsetTop + last.offsetHeight - first.offsetTop}px`;
      }
    };

    const show = (nextStart) => {
      // A rewind to the newest glides back up more slowly than a single step
      root.classList.toggle("is-rewinding", nextStart < start - 1);
      start = Math.min(Math.max(nextStart, 0), lastStart);
      tabs.forEach((tab, i) => {
        const isActive = i >= start && i < start + visible;
        tab.classList.toggle("is-active", isActive);
        if (isActive) {
          tab.setAttribute("aria-current", "true");
        } else {
          tab.removeAttribute("aria-current");
        }
        panels[i].classList.toggle("is-active", isActive);
        panels[i].setAttribute("aria-hidden", String(!isActive));
        // Links in panels outside the window can't take focus
        panels[i].inert = !isActive;
      });
      position();
      restartProgress();
    };

    bar?.addEventListener("animationend", () => show(start >= lastStart ? 0 : start + 1));

    // Pointing at a date (hover or click) brings its event into the window,
    // moving the window as little as possible; a date already in view stays
    // put. Hover waits a moment so sweeping across the line doesn't scroll.
    const reveal = (index) => {
      if (index < start) {
        show(index);
      } else if (index >= start + visible) {
        show(index - visible + 1);
      }
    };

    // Links a date and its event while either is hovered
    const setHovered = (index, isHovered) => {
      tabs[index].classList.toggle("is-hovered", isHovered);
      panels[index].classList.toggle("is-hovered", isHovered);
    };

    let hoverTimer = null;
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => {
        window.clearTimeout(hoverTimer);
        reveal(index);
      });
      tab.addEventListener("mouseenter", () => {
        setHovered(index, true);
        window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(() => reveal(index), 140);
      });
      tab.addEventListener("mouseleave", () => {
        setHovered(index, false);
        window.clearTimeout(hoverTimer);
      });
      panels[index].addEventListener("mouseenter", () => setHovered(index, true));
      panels[index].addEventListener("mouseleave", () => setHovered(index, false));
    });

    // Keyboard focus pauses the roll; a mouse click focusing a date must not
    // (hovering already pauses it, and it should resume when the mouse leaves)
    root.addEventListener("focusin", (event) => {
      focused = event.target.matches(":focus-visible");
      updatePaused();
    });
    root.addEventListener("focusout", (event) => {
      if (root.contains(event.relatedTarget)) return;
      focused = false;
      updatePaused();
    });
    document.addEventListener("visibilitychange", updatePaused);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        offscreen = !entry.isIntersecting;
        updatePaused();
      }).observe(root);
    }
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", restartProgress);
    } else {
      motionQuery.addListener(restartProgress);
    }

    // Re-measure when the stage width changes (text rewraps) or fonts load.
    // Only width matters: our own height writes must not re-trigger it.
    let lastWidth = 0;
    if ("ResizeObserver" in window) {
      new ResizeObserver(([entry]) => {
        const width = Math.round(entry.contentRect.width);
        if (width === lastWidth) return;
        lastWidth = width;
        measure();
      }).observe(viewport);
    }
    document.fonts?.ready.then(measure);

    root.classList.add("is-enhanced");
    measure();
    show(0);
  };

  document.querySelectorAll("[data-home-news]").forEach(initializeNews);
})();
