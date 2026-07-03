(function () {
  "use strict";

  /* ----------------------------------------------------------
     1. BUILD THE PAGE MODEL FROM THE MANIFEST
     ---------------------------------------------------------- */
  function buildModel(images) {
    const pages = [
      { kind: "cover" }
    ];

    let pairId = 0;
    for (let i = 0; i < images.length; i += 2) {
      const q = images[i];
      const a = images[i + 1];
      if (a) {
        pairId++;
        pages.push({ kind: "question", src: q, pairId });
        pages.push({ kind: "answer", src: a, pairId });
      } else {
        // odd one out: no pair, no gate
        pages.push({ kind: "plain", src: q });
      }
    }

    pages.push({ kind: "end" });
    return pages;
  }

  /* ----------------------------------------------------------
     2. RENDER PAGES INTO THE DOM
     ---------------------------------------------------------- */
  function renderPage(model, index, total) {
    const el = document.createElement("div");
    el.className = "page no-anim";
    el.dataset.index = index;

    const front = document.createElement("div");
    front.className = "page-face page-front";

    if (model.kind === "cover") {
      front.innerHTML =
        '<div class="face-plate">' +
        '<div class="rule"></div>' +
        "<h2>" + BOOK_TITLE + "</h2>" +
        "<p>" + BOOK_SUBTITLE + "</p>" +
        '<div class="rule"></div>' +
        "</div>";
    } else if (model.kind === "end") {
      front.innerHTML =
        '<div class="face-plate">' +
        '<div class="rule"></div>' +
        "<h2>Fin</h2>" +
        "<p>Thank you for reading</p>" +
        '<div class="rule"></div>' +
        "</div>";
    } else {
      const img = document.createElement("img");
      img.src = model.src;
      img.alt = model.kind === "question" ? "Quiz question" : model.kind === "answer" ? "Quiz answer" : "Page";
      img.draggable = false;
      front.appendChild(img);

      if (model.kind === "question") {
        const wrap = document.createElement("div");
        wrap.className = "reveal-wrap";
        const btn = document.createElement("button");
        btn.className = "reveal-btn";
        btn.type = "button";
        btn.textContent = "Reveal Answer";
        btn.dataset.revealed = "false";
        btn.dataset.pairId = model.pairId;
        wrap.appendChild(btn);
        front.appendChild(wrap);
      }
    }

    const back = document.createElement("div");
    back.className = "page-face page-back";

    const inner = document.createElement("div");
    inner.className = "page-inner";
    inner.style.position = "absolute";
    inner.style.inset = "0";
    inner.style.transformStyle = "preserve-3d";
    inner.appendChild(front);
    inner.appendChild(back);

    el.appendChild(inner);
    return el;
  }

  /* ----------------------------------------------------------
     3. BOOK CONTROLLER
     ---------------------------------------------------------- */
  function initBook() {
    const bookEl = document.getElementById("book");
    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const deckTrack = document.getElementById("deckTrack");
    const pageLabel = document.getElementById("pageLabel");

    const model = buildModel(CONTENT_IMAGES);
    const total = model.length;

    // current = number of pages currently flipped (0 = at the very front)
    let current = 0;
    const revealed = {}; // pairId -> bool

    // render pages, back to front so DOM order doesn't matter for stacking (z-index handles it)
    const pageEls = model.map((m, i) => {
      const el = renderPage(m, i, total);
      bookEl.appendChild(el);
      return el;
    });

    // build progress dots
    const dots = model.map(() => {
      const d = document.createElement("div");
      d.className = "dot";
      deckTrack.appendChild(d);
      return d;
    });

    function layout(animate) {
      pageEls.forEach((el, i) => {
        if (!animate) el.classList.add("no-anim");
        else el.classList.remove("no-anim");

        if (i < current) {
          el.classList.add("flipped");
          el.style.zIndex = total + i;
        } else {
          el.classList.remove("flipped");
          el.style.zIndex = total * 2 - i;
        }
      });

      // force reflow once so the no-anim class actually applies before we remove it
      if (!animate) {
        void bookEl.offsetHeight;
        pageEls.forEach((el) => el.classList.remove("no-anim"));
      }

      dots.forEach((d, i) => {
        d.classList.toggle("active", i === current || i === current - 1);
        d.classList.toggle("done", i < current);
      });

      pageLabel.textContent = (current + 1) + " / " + total;
      prevBtn.disabled = current <= 0;
      nextBtn.disabled = current >= total - 1;
    }

    function activeQuestionModel() {
      // the page about to be flipped away when moving forward
      return model[current];
    }

    function goNext(force) {
      if (current >= total - 1) return;
      const m = activeQuestionModel();
      if (m.kind === "question" && !revealed[m.pairId] && !force) {
        pulseLock(current);
        return;
      }
      current++;
      layout(true);
    }

    function goPrev() {
      if (current <= 0) return;
      current--;
      layout(true);
    }

    function pulseLock(pageIndex) {
      const btn = pageEls[pageIndex].querySelector(".reveal-btn");
      if (!btn) return;
      btn.classList.remove("locked-pulse");
      void btn.offsetWidth;
      btn.classList.add("locked-pulse");
    }

    function revealAnswer(pairId, pageIndex) {
      revealed[pairId] = true;
      const btn = pageEls[pageIndex].querySelector(".reveal-btn");
      if (btn) {
        btn.dataset.revealed = "true";
        btn.textContent = "Answer Revealed";
      }
    }

    // wire up reveal buttons
    pageEls.forEach((el, i) => {
      const btn = el.querySelector(".reveal-btn");
      if (!btn) return;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (btn.dataset.revealed === "true") return;
        revealAnswer(Number(btn.dataset.pairId), i);
      });
    });

    // nav buttons
    prevBtn.addEventListener("click", goPrev);
    nextBtn.addEventListener("click", () => goNext(false));

    // keyboard
    document.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") goNext(false);
      if (e.key === "ArrowLeft") goPrev();
    });

    // swipe (touch)
    let touchStartX = null;
    bookEl.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0].clientX;
    }, { passive: true });
    bookEl.addEventListener("touchend", (e) => {
      if (touchStartX === null) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 40) {
        if (dx < 0) goNext(false);
        else goPrev();
      }
      touchStartX = null;
    });

    layout(false);
  }

  document.addEventListener("DOMContentLoaded", initBook);
})();
