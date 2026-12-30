"use strict";

(() => {
  const views = Array.from(document.querySelectorAll("#plates li"), item => item.dataset);
  const gallery = document.querySelector(".gallery");
  const dialog = document.getElementById("viewer");
  const stage = dialog.querySelector(".stage");
  const image = stage.querySelector("img");
  const zoomControl = dialog.querySelector(".zoom-toggle");
  const target = dialog.querySelector("[data-target]");
  const canOpen = typeof dialog.showModal === "function";
  const indexOf = key => views.findIndex(item => item.key === key);
  let featured = 0;
  let current = 0;
  let source = null;
  let zoomed = false;

  function setImage(node, view) {
    node.width = Number(view.w);
    node.height = Number(view.h);
    node.alt = view.alt;
    node.src = view.src;
  }

  function caption(root, i) {
    root.querySelector("[data-index]").textContent = String(i + 1).padStart(2, "0");
    root.querySelector("[data-label]").textContent = views[i].title;
  }

  function feature(i) {
    const a = gallery.querySelector("[data-plate]");
    const view = views[i];
    featured = i;
    a.href = view.src;
    a.dataset.plate = view.key;
    a.setAttribute("aria-label", "Enlarge image, " + view.title);
    setImage(a.querySelector("img"), view);
    caption(gallery, i);
    gallery.querySelectorAll("[data-choose]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.choose === view.key));
    });
  }

  function setZoom(value, point) {
    const view = views[current];
    const bounds = stage.getBoundingClientRect();
    const fit = Math.min(bounds.width / view.w, bounds.height / view.h);
    zoomed = value;
    zoomControl.setAttribute("aria-pressed", String(value));
    zoomControl.setAttribute("aria-label", value ? "Zoom out" : "Zoom in");
    stage.classList.toggle("zoomed", value);
    if (!value) {
      image.style.removeProperty("width");
      image.style.removeProperty("height");
      stage.scrollLeft = stage.scrollTop = 0;
      return;
    }
    const width = Math.ceil(view.w * fit * 2.5);
    const height = Math.ceil(view.h * fit * 2.5);
    const x = point ? (point.clientX - bounds.left - bounds.width / 2) / (view.w * fit) : 0;
    const y = point ? (point.clientY - bounds.top - bounds.height / 2) / (view.h * fit) : 0;
    image.style.width = width + "px";
    image.style.height = height + "px";
    stage.scrollLeft = (.5 + x) * width - stage.clientWidth / 2;
    stage.scrollTop = (.5 + y) * height - stage.clientHeight / 2;
  }

  function show(i) {
    current = i;
    const view = views[i];
    setZoom(false);
    setImage(image, view);
    caption(dialog, i);
    dialog.querySelector(".save").href = view.src;
    target.href = view.url;
    target.setAttribute("aria-label", view.title + (view.key === "hero" ? ", view all objects" : ", view object"));
  }

  // Keep the main figure and the full-screen viewer in the same reading order.
  function controls(root, position, go) {
    const step = n => go((position() + n + views.length) % views.length);
    root.querySelectorAll("[data-dir]").forEach(button => {
      button.addEventListener("click", () => step(Number(button.dataset.dir)));
    });
    root.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (root === dialog && zoomed && stage.contains(event.target)) return;
      const commands = {
        ArrowLeft: () => step(-1),
        ArrowRight: () => step(1),
        Home: () => go(0),
        End: () => go(views.length - 1)
      };
      if (!Object.prototype.hasOwnProperty.call(commands, event.key)) return;
      event.preventDefault();
      commands[event.key]();
    });

    const region = root === gallery ? root.querySelector(".art") : stage;
    let start = null;
    let skipClick = false;
    region.addEventListener("pointerdown", event => {
      skipClick = false;
      start = null;
      if (event.button !== 0 || !event.isPrimary) return;
      const pan = root === dialog && zoomed;
      if (pan && event.pointerType !== "mouse") return; // Keep touch scrolling native.
      start = {x: event.clientX, y: event.clientY, id: event.pointerId, pan,
               left: region.scrollLeft, top: region.scrollTop};
    });
    region.addEventListener("pointermove", event => {
      if (start?.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!skipClick && Math.hypot(dx, dy) < 9) return;
      if (!skipClick) region.setPointerCapture(event.pointerId);
      skipClick = true;
      if (start.pan) {
        region.classList.add("dragging");
        region.scrollLeft = start.left - dx;
        region.scrollTop = start.top - dy;
      }
    });
    function finish(event) {
      if (start?.id !== event.pointerId) return;
      region.classList.remove("dragging");
      if (event.type === "pointerup" && !start.pan) {
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.45) {
          skipClick = true;
          step(dx < 0 ? 1 : -1);
        }
      }
      start = null;
    }
    region.addEventListener("pointerup", finish);
    region.addEventListener("pointercancel", finish);
    region.addEventListener("click", event => {
      if (!skipClick || !event.detail) return;
      skipClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    root.querySelectorAll("[data-js]").forEach(el => { el.hidden = false; });
  }

  if (gallery) {
    controls(gallery, () => featured, feature);
    gallery.querySelectorAll("[data-choose]").forEach(button => {
      button.addEventListener("click", () => feature(indexOf(button.dataset.choose)));
    });
  }
  if (!canOpen) return;
  controls(dialog, () => current, show);
  document.querySelectorAll("[data-plate]").forEach(el => {
    el.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button) return;
      event.preventDefault();
      source = el;
      show(indexOf(el.dataset.plate));
      dialog.showModal();
    });
  });

  dialog.querySelector(".dismiss").addEventListener("click", () => dialog.close());
  zoomControl.addEventListener("click", () => {
    setZoom(!zoomed);
    if (zoomed) stage.focus({preventScroll: true});
  });
  stage.addEventListener("click", event => setZoom(!zoomed, event));
  stage.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setZoom(!zoomed);
    }
  });
  dialog.addEventListener("close", () => {
    if (gallery?.contains(source)) feature(current);
    setZoom(false);
    source?.focus({preventScroll: true});
  });
  window.addEventListener("resize", () => {
    if (dialog.open && zoomed) setZoom(false);
  });
})();
