const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* Reveal sections as they enter. Content is visible without JavaScript. */
const reveals = Array.from(document.querySelectorAll(".reveal"));

if (!("IntersectionObserver" in window) || reduceMotion.matches) {
  reveals.forEach((el) => el.classList.add("is-in"));
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
  );
  reveals.forEach((el) => observer.observe(el));
}

/* Project carousel: projects, photos, filters, and a 3-second auto change. */
const carousel = document.getElementById("work-carousel");
const slides = Array.from(document.querySelectorAll(".slide"));
const filters = Array.from(document.querySelectorAll(".filter"));
const dotsWrap = carousel ? carousel.querySelector(".carousel-dots") : null;
const prevButton = document.getElementById("carousel-prev");
const nextButton = document.getElementById("carousel-next");

let current = 0;
let paused = false;
let timer = 0;

function visibleSlides() {
  return slides.filter((slide) => !slide.hidden);
}

function framesOf(slide) {
  return Array.from(slide.querySelectorAll(".slide-frame"));
}

function showFrame(slide, index) {
  const frames = framesOf(slide);
  if (!frames.length) return;
  const target = (index + frames.length) % frames.length;
  frames.forEach((frame, i) => frame.classList.toggle("is-on", i === target));
  const count = slide.querySelector(".slide-count");
  if (count) count.textContent = `${target + 1} / ${frames.length}`;
  slide.dataset.photo = String(target);
}

function renderDots() {
  if (!dotsWrap) return;
  const list = visibleSlides();
  dotsWrap.replaceChildren();
  list.forEach((slide, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Show ${slide.dataset.name}`);
    if (i === current) dot.setAttribute("aria-current", "true");
    dot.addEventListener("click", () => {
      showProject(i);
      restart();
    });
    dotsWrap.appendChild(dot);
  });
}

function showProject(index, resetPhoto = true) {
  const list = visibleSlides();
  if (!list.length) return;
  current = (index + list.length) % list.length;
  const slide = list[current];
  slides.forEach((other) => other.classList.remove("is-active"));
  slide.classList.add("is-active");
  const photo = resetPhoto ? 0 : Number(slide.dataset.photo || 0);
  showFrame(slide, photo);
  slide.setAttribute("aria-label", `${current + 1} of ${list.length}: ${slide.dataset.name}`);
  renderDots();
}

function step() {
  const list = visibleSlides();
  const slide = list[current];
  if (!slide) return;
  const frames = framesOf(slide);
  const photo = Number(slide.dataset.photo || 0);
  if (photo + 1 < frames.length) {
    showFrame(slide, photo + 1);
  } else {
    showProject(current + 1);
  }
}

function restart() {
  window.clearInterval(timer);
  if (reduceMotion.matches) return;
  timer = window.setInterval(() => {
    if (!paused && !document.hidden) step();
  }, 3000);
}

if (prevButton) {
  prevButton.addEventListener("click", () => {
    showProject(current - 1);
    restart();
  });
}

if (nextButton) {
  nextButton.addEventListener("click", () => {
    showProject(current + 1);
    restart();
  });
}

if (carousel) {
  carousel.addEventListener("pointerenter", () => {
    paused = true;
  });
  carousel.addEventListener("pointerleave", () => {
    paused = false;
  });
  carousel.addEventListener("focusin", () => {
    paused = true;
  });
  carousel.addEventListener("focusout", () => {
    paused = false;
  });
}

filters.forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    filters.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    slides.forEach((slide) => {
      const kinds = (slide.dataset.kinds || "").split(" ");
      slide.hidden = !(filter === "all" || kinds.includes(filter));
    });
    showProject(0);
    restart();
  });
});

if (carousel && slides.length) {
  showProject(0);
  restart();
}

/* Shamir 2-of-3 over GF(256), running locally in this page. */
function gmul(a, b) {
  let product = 0;
  for (let i = 0; i < 8; i += 1) {
    if (b & 1) product ^= a;
    const high = a & 0x80;
    a = (a << 1) & 0xff;
    if (high) a ^= 0x1b;
    b >>= 1;
  }
  return product;
}

function gpow(a, power) {
  let result = 1;
  while (power > 0) {
    if (power & 1) result = gmul(result, a);
    a = gmul(a, a);
    power >>= 1;
  }
  return result;
}

function ginv(a) {
  return gpow(a, 254);
}

function randomNonZero() {
  const value = new Uint8Array(1);
  do {
    crypto.getRandomValues(value);
  } while (value[0] === 0);
  return value[0];
}

function reconstruct(y1, x1, y2, x2) {
  const slope = gmul(y1 ^ y2, ginv(x1 ^ x2));
  return y1 ^ gmul(slope, x1);
}

const input = document.getElementById("secret-input");
const shareButtons = Array.from(document.querySelectorAll(".share"));
const resultText = document.getElementById("result-text");
const resultStatus = document.getElementById("result-status");
const resplit = document.getElementById("resplit");
const selected = new Set([0, 2]);
let shares = [];

function renderShareValues() {
  shareButtons.forEach((button, index) => {
    const value = shares[index];
    const target = button.querySelector(".share-value");
    if (!value || !target) return;
    const hex = Array.from(value, (byte) => byte.toString(16).padStart(2, "0")).join(""); // taste-skill-ignore
    target.textContent = hex.slice(0, 8) + "…";
  });
}

function updateResult() {
  if (!resultText || !resultStatus) return;
  const picked = Array.from(selected).sort((a, b) => a - b);

  if (picked.length < 2) {
    resultText.textContent = "—";
    resultStatus.textContent = "One share is noise. Select another.";
    return;
  }

  const first = picked[0];
  const second = picked[1];
  const bytes = new Uint8Array(shares[first].length);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = reconstruct(shares[first][i], first + 1, shares[second][i], second + 1);
  }

  let message;
  try {
    message = new TextDecoder().decode(bytes);
  } catch {
    message = "Could not decode the rebuilt bytes.";
  }

  resultText.textContent = message;
  if (picked.length === 3) {
    resultStatus.textContent = "All three selected. Any two are enough.";
  } else {
    resultStatus.textContent = `Shares ${first + 1} and ${second + 1} rebuilt it.`;
  }
}

function splitSecret() {
  const text = (input && input.value.trim()) || "Any two shares rebuild this sentence.";
  const bytes = new TextEncoder().encode(text);
  shares = [new Uint8Array(bytes.length), new Uint8Array(bytes.length), new Uint8Array(bytes.length)];

  bytes.forEach((secretByte, index) => {
    const slope = randomNonZero();
    for (let share = 0; share < 3; share += 1) {
      const x = share + 1;
      shares[share][index] = secretByte ^ gmul(slope, x);
    }
  });

  shareButtons.forEach((button, index) => {
    button.setAttribute("aria-pressed", String(selected.has(index)));
  });

  renderShareValues();
  updateResult();
}

shareButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const index = Number(button.dataset.share);
    if (selected.has(index)) {
      selected.delete(index);
    } else {
      selected.add(index);
    }
    button.setAttribute("aria-pressed", String(selected.has(index)));
    updateResult();
  });
});

if (resplit) {
  resplit.addEventListener("click", splitSecret);
}

if (input) {
  let timer;
  input.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(splitSecret, 220);
  });
}

if (shareButtons.length && resultText) {
  splitSecret();
}

/* API authorization trace: replay a DELETE as the owner or as a signed-in stranger. */
const traceSection = document.getElementById("trace");

if (traceSection) {
  const roleButtons = Array.from(traceSection.querySelectorAll(".role"));
  const endpointButtons = Array.from(traceSection.querySelectorAll(".endpoint"));
  const pathLine = document.getElementById("trace-path");
  const statusLine = document.getElementById("trace-status");
  const noteLine = document.getElementById("trace-note");
  const codeLine = document.getElementById("trace-code");
  const rail = document.getElementById("trace-rail");
  const nodes = {
    route: rail.querySelector('[data-node="route"]'),
    gate: rail.querySelector('[data-node="gate"]'),
    model: rail.querySelector('[data-node="model"]'),
  };

  const traceData = {
    post: {
      path: "/api/posts/142",
      binding: "{post} resolved",
      code: "Route::delete('/posts/{post}', [PostController::class, 'destroy'])\n    ->can('delete', 'post');\n\npublic function destroy(Post $post)\n{\n    $this->authorize('delete', $post); // Gate -> PostPolicy\n    $post->delete();\n}",
      owner: {
        status: "204 No Content",
        note: "The owner deleted their own post. PostPolicy allowed it.",
        kind: "ok",
        gate: { value: "allowed", note: "PostPolicy::delete", state: "pass" },
        model: { value: "delete() ran", note: "row removed", state: "pass" },
      },
      stranger: {
        status: "403 Forbidden",
        note: "The policy stopped the request. Nothing reached the model.",
        kind: "forbidden",
        gate: { value: "denied", note: "PostPolicy::delete", state: "deny" },
        model: { value: "never reached", note: "row intact", state: "skip" },
      },
    },
    user: {
      path: "/api/users/88",
      binding: "{user} resolved",
      code: "Route::delete('/users/{user}', [UserController::class, 'destroy']);\n\npublic function destroy(User $user)\n{\n    $user->delete(); // no authorize(), no policy\n}",
      owner: {
        status: "204 No Content",
        note: "Deleted. With no policy on this route, ownership never entered the decision.",
        kind: "ok",
        gate: { value: "not called", note: "no authorize()", state: "skip" },
        model: { value: "delete() ran", note: "row removed", state: "pass" },
      },
      stranger: {
        status: "204 No Content",
        note: "User 88 was deleted by an account with no rights to it. Nothing asked who owned it.",
        kind: "deleted",
        gate: { value: "not called", note: "no authorize()", state: "skip" },
        model: { value: "delete() ran", note: "row removed", state: "danger" },
      },
    },
    invoice: {
      path: "/api/invoices/9",
      binding: "{invoice} resolved",
      code: "Route::delete('/invoices/{invoice}', [InvoiceController::class, 'destroy']);\n\npublic function destroy(Invoice $invoice)\n{\n    $invoice->delete(); // no authorize(), no policy\n}",
      owner: {
        status: "204 No Content",
        note: "Deleted. No policy ran here either; the missing check is the finding.",
        kind: "ok",
        gate: { value: "not called", note: "no authorize()", state: "skip" },
        model: { value: "delete() ran", note: "row removed", state: "pass" },
      },
      stranger: {
        status: "204 No Content",
        note: "Invoice 9 was deleted from another account. The route never asked who owned it.",
        kind: "deleted",
        gate: { value: "not called", note: "no authorize()", state: "skip" },
        model: { value: "delete() ran", note: "row removed", state: "danger" },
      },
    },
  };

  let activeRole = "stranger";
  let activeEndpoint = "user";

  function setNode(node, state) {
    node.classList.remove("is-pass", "is-deny", "is-skip", "is-danger");
    node.classList.add(`is-${state.state}`);
    node.querySelector(".node-value").textContent = state.value;
    node.querySelector(".node-note").textContent = state.note;
  }

  function renderTrace() {
    const endpoint = traceData[activeEndpoint];
    const result = endpoint[activeRole];

    roleButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.role === activeRole));
    });
    endpointButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.endpoint === activeEndpoint));
    });

    pathLine.textContent = endpoint.path;
    setNode(nodes.route, { value: endpoint.binding, note: "record loaded", state: "pass" });
    setNode(nodes.gate, result.gate);
    setNode(nodes.model, result.model);

    statusLine.textContent = result.status;
    statusLine.classList.remove("is-forbidden", "is-deleted", "is-ok");
    statusLine.classList.add(`is-${result.kind}`);
    noteLine.textContent = result.note;
    codeLine.textContent = endpoint.code;
  }

  roleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeRole = button.dataset.role;
      renderTrace();
    });
  });

  endpointButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeEndpoint = button.dataset.endpoint;
      renderTrace();
    });
  });

  renderTrace();
}

/* Contact: compose a real email instead of pretending to submit somewhere. */
const contactForm = document.getElementById("contact-form");

if (contactForm) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = document.getElementById("contact-name").value.trim();
    const email = document.getElementById("contact-email").value.trim();
    const subject = encodeURIComponent(name ? `Portfolio enquiry from ${name}` : "Portfolio enquiry");
    const bodyLines = [
      "Hi Aflah,",
      "",
      "",
      name || email ? `From: ${[name, email].filter(Boolean).join(" · ")}` : "",
      "",
      "Sent from ardhenisaflah.github.io",
    ].filter((line) => line !== "");
    const body = encodeURIComponent(bodyLines.join("\n"));
    window.location.href = `mailto:aflahdenis9@gmail.com?subject=${subject}&body=${body}`;
  });
}
