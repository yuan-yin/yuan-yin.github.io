// Front-page selected publications: a window of cards (three, or two on
// phones) that slides one card at a time, sideways on wide screens and
// upward on phones where the cards stack. One dot per paper; a pill behind
// the dots in view slides along. An invisible element's CSS animation is
// the roll timer: when it ends the window moves on, rewinding after the last paper.
// Hover, keyboard focus, a hidden browser tab or scrolling it off-screen
// pause it.
(() => {
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const narrowQuery = window.matchMedia("(max-width: 767.98px)");

  const initializeSlider = (root) => {
    const viewport = root.querySelector(".about-selected-publications__viewport");
    const track = root.querySelector("ol.bibliography");
    const items = track ? Array.from(track.children) : [];
    const dotsRow = root.querySelector(".about-selected-publications__dots");
    const pill = root.querySelector(".about-selected-publications__window");
    const progress = root.querySelector(".about-selected-publications__progress");
    const readCount = (value) => Math.max(Number.parseInt(value || "1", 10) || 1, 1);

    if (!viewport || !track || items.length === 0 || !dotsRow) return;

    let start = 0;
    let focused = false;
    let offscreen = false;
    let itemHeight = 0;

    const vertical = () => narrowQuery.matches;
    const visible = () => Math.min(readCount(vertical() ? root.dataset.visibleNarrow : root.dataset.visible), items.length);
    const lastStart = () => items.length - visible();
    const autoplay = () => lastStart() > 0 && !motionQuery.matches;

    const updatePaused = () => {
      root.classList.toggle("is-paused", focused || offscreen || document.hidden);
    };

    const restartProgress = () => {
      root.classList.remove("is-rolling");
      if (progress) void progress.offsetWidth;
      root.classList.toggle("is-rolling", autoplay());
    };

    // One dot per paper, labeled with its title
    const dots = items.map((item, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "about-selected-publications__dot";
      const title = item.querySelector(".title")?.textContent?.trim() || `Publication ${index + 1}`;
      dot.setAttribute("aria-label", `Show ${title}`);
      dot.title = title;
      dotsRow.appendChild(dot);
      return dot;
    });
    dotsRow.hidden = false;

    const gap = () => {
      const style = getComputedStyle(track);
      return Number.parseFloat(vertical() ? style.rowGap : style.columnGap) || 0;
    };

    // Phones: stacked cards all take the tallest card's height, so each step
    // moves the same distance and the box never changes height. Wide screens
    // need nothing: cards in one flex row already stretch to the tallest.
    const measure = () => {
      items.forEach((item) => {
        item.style.height = "";
      });
      viewport.style.height = "";
      if (vertical()) {
        itemHeight = Math.max(...items.map((item) => item.offsetHeight));
        items.forEach((item) => {
          item.style.height = `${itemHeight}px`;
        });
        // The viewport's padding is its bleed around the cards
        const style = getComputedStyle(viewport);
        const bleed = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
        viewport.style.height = `${visible() * itemHeight + (visible() - 1) * gap() + bleed}px`;
      }
      position();
    };

    const position = () => {
      if (vertical()) {
        track.style.transform = `translateY(${-start * (itemHeight + gap())}px)`;
      } else {
        const stride = items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : 0;
        track.style.transform = `translateX(${-start * stride}px)`;
      }
      if (pill) {
        const first = dots[start];
        const last = dots[Math.min(start + visible(), dots.length) - 1];
        pill.style.left = `${first.offsetLeft}px`;
        pill.style.width = `${last.offsetLeft + last.offsetWidth - first.offsetLeft}px`;
      }
    };

    const show = (nextStart) => {
      root.classList.toggle("is-rewinding", nextStart < start - 1);
      start = Math.min(Math.max(nextStart, 0), lastStart());
      items.forEach((item, i) => {
        const isActive = i >= start && i < start + visible();
        item.classList.toggle("is-active", isActive);
        item.setAttribute("aria-hidden", String(!isActive));
        // Links on cards outside the window can't take focus
        item.inert = !isActive;
        dots[i].classList.toggle("is-active", isActive);
        if (isActive) {
          dots[i].setAttribute("aria-current", "true");
        } else {
          dots[i].removeAttribute("aria-current");
        }
      });
      position();
      restartProgress();
    };

    progress?.addEventListener("animationend", () => show(start >= lastStart() ? 0 : start + 1));

    // Pointing at a dot (hover or click) brings its paper into the window,
    // moving it as little as possible. Hover waits a moment so sweeping
    // across the dots doesn't slide the cards.
    const reveal = (index) => {
      if (index < start) {
        show(index);
      } else if (index >= start + visible()) {
        show(index - visible() + 1);
      }
    };

    const setHovered = (index, isHovered) => {
      dots[index].classList.toggle("is-hovered", isHovered);
    };

    let hoverTimer = null;
    dots.forEach((dot, index) => {
      dot.addEventListener("click", () => {
        window.clearTimeout(hoverTimer);
        reveal(index);
      });
      dot.addEventListener("mouseenter", () => {
        setHovered(index, true);
        window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(() => reveal(index), 140);
      });
      dot.addEventListener("mouseleave", () => {
        setHovered(index, false);
        window.clearTimeout(hoverTimer);
      });
      items[index].addEventListener("mouseenter", () => setHovered(index, true));
      items[index].addEventListener("mouseleave", () => setHovered(index, false));
    });

    // Keyboard focus pauses the roll; a mouse click focusing a dot must not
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
        // Thumbnails are lazy, so off-window cards would slide past blank;
        // load them all once the slider is on screen
        if (entry.isIntersecting) {
          root.querySelectorAll('img[loading="lazy"]').forEach((image) => {
            image.loading = "eager";
          });
        }
      }).observe(root);
    }
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", restartProgress);
    } else {
      motionQuery.addListener(restartProgress);
    }

    const relayout = () => {
      measure();
      show(start);
    };
    if (narrowQuery.addEventListener) {
      narrowQuery.addEventListener("change", relayout);
    } else {
      narrowQuery.addListener(relayout);
    }

    // Re-measure when the width changes (text rewraps), and once images and
    // fonts have loaded. Only width matters: our own height writes must not
    // re-trigger it.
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
    root.querySelectorAll("img").forEach((image) => image.addEventListener("load", measure, { once: true }));

    root.classList.add("is-enhanced");
    measure();
    show(0);
  };

  document.querySelectorAll("[data-pub-slider]").forEach(initializeSlider);
})();
