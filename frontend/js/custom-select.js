window.NammaListSelect = (() => {
  const enhanced = new WeakMap();
  let observer = null;
  let sequence = 0;

  function selectedLabel(select) {
    if (select.multiple) {
      const selected = [...select.selectedOptions].map((option) => option.label || option.textContent.trim());
      return selected.length ? selected.join(", ") : "Select options";
    }
    const option = select.selectedOptions[0];
    return option ? option.label || option.textContent.trim() : "Select an option";
  }

  function markActive(select, list) {
    const selectedValues = new Set([...select.selectedOptions].map((option) => option.value));
    list.querySelectorAll(".nl-select-option").forEach((item) => {
      const active = selectedValues.has(item.dataset.value);
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
    });
  }

  function close(wrapper, returnFocus = false) {
    const state = wrapper && enhanced.get(wrapper.querySelector("select.nl-select-native"));
    if (!state || state.menu.hidden) return;
    state.menu.hidden = true;
    state.wrapper.classList.remove("is-open");
    state.trigger.setAttribute("aria-expanded", "false");
    if (returnFocus) state.trigger.focus();
  }

  function closeOthers(keep = null) {
    document.querySelectorAll(".nl-select.is-open").forEach((wrapper) => {
      if (wrapper !== keep) close(wrapper);
    });
  }

  function sync(select) {
    const state = enhanced.get(select);
    if (!state) return;
    state.label.textContent = selectedLabel(select);
    state.trigger.disabled = select.disabled;
    state.trigger.setAttribute("aria-disabled", String(select.disabled));
    state.trigger.toggleAttribute("aria-invalid", select.getAttribute("aria-invalid") === "true");
    state.trigger.setAttribute("aria-required", String(select.required));
    markActive(select, state.menu);
  }

  function choose(select, option, state) {
    if (option.disabled) return;
    if (select.multiple) {
      option.selected = !option.selected;
    } else {
      select.value = option.value;
    }
    select.dispatchEvent(new Event("change", { bubbles: true }));
    sync(select);
    if (!select.multiple) close(state.wrapper, true);
  }

  function buildOptions(select, state) {
    state.menu.replaceChildren();
    [...select.options].forEach((option) => {
      const item = document.createElement("li");
      item.className = "nl-select-option";
      item.setAttribute("role", "option");
      item.setAttribute("tabindex", "-1");
      item.dataset.value = option.value;
      item.textContent = option.label || option.textContent.trim();
      if (option.disabled) {
        item.classList.add("is-disabled");
        item.setAttribute("aria-disabled", "true");
      }
      const check = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      check.setAttribute("class", "nl-select-check");
      check.setAttribute("width", "15");
      check.setAttribute("height", "15");
      check.setAttribute("viewBox", "0 0 24 24");
      check.setAttribute("aria-hidden", "true");
      check.setAttribute("fill", "none");
      check.setAttribute("stroke", "currentColor");
      check.setAttribute("stroke-width", "2.2");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M5 12.5l4.5 4.5L19 7.5");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      check.append(path);
      item.append(check);
      item.addEventListener("click", () => choose(select, option, state));
      state.menu.append(item);
    });
    state.menu.setAttribute("aria-multiselectable", String(select.multiple));
    sync(select);
  }

  function optionItems(state) {
    return [...state.menu.querySelectorAll('.nl-select-option:not([aria-disabled="true"])')];
  }

  function focusSelected(state) {
    const active = state.menu.querySelector('.nl-select-option.is-active:not([aria-disabled="true"])');
    (active || optionItems(state)[0])?.focus();
  }

  function open(select, state) {
    if (select.disabled) return;
    const languageMenu = document.getElementById("langMenu");
    const languageTrigger = document.getElementById("langTrigger");
    if (languageMenu && !languageMenu.hidden && languageTrigger) languageTrigger.click();
    closeOthers(state.wrapper);
    state.menu.hidden = false;
    state.wrapper.classList.add("is-open");
    state.trigger.setAttribute("aria-expanded", "true");
    focusSelected(state);
  }

  function enhance(select) {
    if (!(select instanceof HTMLSelectElement) || enhanced.has(select)) return;
    if (select.id === "langSelect" || select.hasAttribute("data-native-select")) return;
    if (select.closest(".nl-select")) return;

    const computed = getComputedStyle(select);
    const wrapper = document.createElement("div");
    wrapper.className = "nl-select";
    const isCompact = select.id === "pageSizeSelect" || Boolean(select.closest(".pagination-controls")) || parseFloat(computed.height) <= 30;
    if (isCompact) wrapper.classList.add("is-compact");
    if (select.closest(".form-field") || select.closest(".account-form label")) {
      wrapper.style.width = "100%";
    } else if (computed.width && computed.width !== "auto") {
      wrapper.style.width = computed.width;
    }

    if (!select.id) {
      sequence += 1;
      select.id = `nl-select-native-${sequence}`;
    }
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "nl-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", `nl-select-menu-${select.id}`);
    const explicitLabel = select.getAttribute("aria-label");
    const linkedLabel = [...document.querySelectorAll("label[for]")].find((label) => label.htmlFor === select.id);
    if (explicitLabel) trigger.setAttribute("aria-label", explicitLabel);
    else if (linkedLabel) trigger.setAttribute("aria-label", linkedLabel.textContent.trim());

    const label = document.createElement("span");
    label.className = "nl-select-label";
    const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    chevron.setAttribute("class", "nl-select-chevron");
    chevron.setAttribute("width", "14");
    chevron.setAttribute("height", "14");
    chevron.setAttribute("viewBox", "0 0 24 24");
    chevron.setAttribute("aria-hidden", "true");
    chevron.setAttribute("fill", "none");
    chevron.setAttribute("stroke", "currentColor");
    chevron.setAttribute("stroke-width", "2");
    const chevronPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    chevronPath.setAttribute("d", "m6 9 6 6 6-6");
    chevronPath.setAttribute("stroke-linecap", "round");
    chevronPath.setAttribute("stroke-linejoin", "round");
    chevron.append(chevronPath);
    trigger.append(label, chevron);

    const menu = document.createElement("ul");
    menu.className = "nl-select-menu";
    menu.id = `nl-select-menu-${select.id}`;
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    const state = { wrapper, trigger, label, menu };
    enhanced.set(select, state);
    const parent = select.parentNode;
    parent.insertBefore(wrapper, select);
    wrapper.append(select, trigger, menu);
    select.classList.add("nl-select-native");
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");
    if (linkedLabel) linkedLabel.htmlFor = trigger.id || (trigger.id = `nl-select-trigger-${select.id}`);

    trigger.style.height = computed.height;
    trigger.style.fontSize = computed.fontSize;
    if (select.closest(".pagination-controls")) trigger.setAttribute("aria-label", "Rows per page");
    trigger.addEventListener("click", () => {
      if (menu.hidden) open(select, state);
      else close(wrapper);
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        open(select, state);
      }
    });
    menu.addEventListener("keydown", (event) => {
      const items = optionItems(state);
      const current = items.indexOf(document.activeElement);
      let target = null;
      if (event.key === "ArrowDown") target = items[Math.min(items.length - 1, current + 1)];
      else if (event.key === "ArrowUp") target = items[Math.max(0, current - 1)];
      else if (event.key === "Home") target = items[0];
      else if (event.key === "End") target = items.at(-1);
      else if (event.key === "Escape") { event.preventDefault(); close(wrapper, true); return; }
      else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const item = document.activeElement;
        const option = [...select.options].find((candidate) => candidate.value === item?.dataset.value);
        if (option) choose(select, option, state);
        return;
      }
      if (target) { event.preventDefault(); target.focus(); }
    });
    select.addEventListener("change", () => sync(select));
    select.addEventListener("invalid", (event) => {
      event.preventDefault();
      trigger.setAttribute("aria-invalid", "true");
      trigger.focus();
    });
    if (select.form) select.form.addEventListener("reset", () => requestAnimationFrame(() => sync(select)));

    const optionObserver = new MutationObserver(() => buildOptions(select, state));
    optionObserver.observe(select, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["value", "label", "disabled", "selected", "aria-invalid", "required"] });
    state.optionObserver = optionObserver;
    buildOptions(select, state);
  }

  function scan(root = document) {
    if (root instanceof HTMLSelectElement) enhance(root);
    root.querySelectorAll?.("select").forEach(enhance);
  }

  function closeOnDocument(event) {
    if (event.target.closest?.("#langDropdown")) {
      closeOthers();
      return;
    }
    if (!event.target.closest?.(".nl-select")) closeOthers();
  }

  function init(root = document) {
    scan(root);
    if (!observer && document.body) {
      observer = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE) scan(node);
      })));
      observer.observe(document.body, { childList: true, subtree: true });
      document.addEventListener("click", closeOnDocument);
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          const openWrapper = document.querySelector(".nl-select.is-open");
          if (openWrapper) {
            event.preventDefault();
            close(openWrapper, true);
          }
        }
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init(), { once: true });
  else init();

  return { init, enhance, closeAll: () => closeOthers() };
})();
