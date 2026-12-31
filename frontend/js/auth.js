window.NammaListAuth = {
  onAuthenticated: null,
  mode: "register",

  render(mode = this.mode, preserved = {}) {
    this.mode = mode;
    const I = window.NammaListI18n;
    const t = (key, params) => I.t(key, params);
    const gate = document.getElementById("authGate");
    gate.hidden = false;
    const symbols = `<svg aria-hidden="true" width="0" height="0" style="position:absolute"><symbol id="auth-book" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 8h8M8 12h5M8 16h7M2.5 5v14" fill="none" stroke="currentColor" stroke-width="1.8"/></symbol><symbol id="auth-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 20c.4-4 2.8-6 7-6s6.6 2 7 6" fill="none" stroke="currentColor" stroke-width="1.6"/></symbol><symbol id="auth-lock" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.6"/></symbol><symbol id="auth-cal" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 3v4m8-4v4M4 9h16" stroke="currentColor" stroke-width="1.6"/></symbol><symbol id="auth-eye" viewBox="0 0 24 24"><path d="M2.5 12s3.2-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.2 5.5-9.5 5.5S2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/></symbol></svg>`;
    const passwordField = (id, labelKey, placeholderKey) => `<div class="field"><label for="${id}">${t(labelKey)}</label><div class="control"><svg><use href="#auth-lock"></use></svg><input id="${id}" type="password" autocomplete="${id === "password" && mode === "login" ? "current-password" : "new-password"}" placeholder="${t(placeholderKey)}"><button class="toggle" type="button" aria-label="Show password" aria-pressed="false" data-toggle="${id}"><svg><use href="#auth-eye"></use></svg></button></div></div>`;
    const isRegister = mode === "register";
    const langPills = I.SUPPORTED.map((code) => `<button type="button" class="lang-pill ${I.getLang() === code ? "active" : ""}" data-lang="${code}" aria-pressed="${I.getLang() === code}">${I.LABELS[code]}</button>`).join("");
    gate.innerHTML = `${symbols}<div class="shell"><section class="brand"><div class="brand-top"><div class="wordmark"><svg class="logo"><use href="#auth-book"></use></svg>${t("app.name")}</div></div><div class="brand-copy"><div class="brand-content"><h1>${t("auth.brand_headline")}</h1><p class="brand-subtitle">${t("auth.brand_sub")}</p></div><div class="passbook"><div class="pb-back"></div><article class="pb-page"><div class="pb-stamp">✓ BALANCED</div><header class="pb-head"><div><span class="pb-kicker">PASSBOOK</span><strong>Weekly groceries</strong></div><span class="pb-date">Sat, 12 Apr</span></header><table class="pb-table"><thead><tr><th>ITEM</th><th>QTY</th><th>PRICE</th></tr></thead><tbody><tr><td>Toor dal</td><td>1 kg</td><td>₹ 168</td></tr><tr><td>Filter coffee powder</td><td>500 g</td><td>₹ 245</td></tr><tr><td>Tomatoes</td><td>2 kg</td><td>₹ 76</td></tr><tr><td>Curd</td><td>4 pk</td><td>₹ 120</td></tr><tr><td>Ragi flour</td><td>1 kg</td><td>₹ 64</td></tr></tbody></table><footer class="pb-foot"><span>5 items</span><span>Total&nbsp; <strong>₹ 673</strong></span></footer></article></div></div><footer class="trust">${t("auth.brand_trust")}</footer></section><section class="panel"><div class="lang-switch" aria-label="${t("auth.language_label")}">${langPills}</div><div class="form-wrap"><div class="mobile-brand"><svg class="logo"><use href="#auth-book"></use></svg>${t("app.name")}</div><div id="authFormView"><h2>${t(isRegister ? "auth.create_title" : "auth.signin_title")}</h2><p class="subtitle">${t(isRegister ? "auth.create_lead" : "auth.signin_lead")}</p><form id="authForm" novalidate><div class="field"><label for="username">${t("auth.username")}</label><div class="control"><svg><use href="#auth-user"></use></svg><input id="username" type="text" autocomplete="username" placeholder="${t("auth.username_placeholder")}" maxlength="20"></div><p class="hint">${t("auth.username_hint")}</p></div>${passwordField("password", "auth.password", isRegister ? "auth.password_placeholder" : "auth.password_placeholder")} ${isRegister ? `<div class="meter"><div class="meter-bars"><i></i><i></i><i></i><i></i></div><span id="strengthLabel" class="meter-label">${t("auth.strength")}</span></div><div class="rules"><span data-rule="length">${t("auth.rule_len")}</span><span data-rule="case">${t("auth.rule_case")}</span><span data-rule="number">${t("auth.rule_num")}</span><span data-rule="symbol">${t("auth.rule_sym")}</span></div>${passwordField("confirm", "auth.confirm", "auth.confirm_placeholder")}<div class="field"><label for="age">${t("auth.age")}</label><div class="control"><svg><use href="#auth-cal"></use></svg><input id="age" type="number" min="15" max="120" step="1" inputmode="numeric" placeholder="${t("auth.age_placeholder")}"></div><p class="hint">${t("auth.age_hint")}</p></div>` : ""}<p id="formError" class="form-error" role="alert"></p><button id="submit" class="cta" type="submit" disabled>${t(isRegister ? "auth.create_cta" : "auth.signin_cta")}<span aria-hidden="true">→</span></button></form><p class="switch">${t(isRegister ? "auth.have_account" : "auth.new_account")} <button type="button" data-switch="${isRegister ? "login" : "register"}">${t(isRegister ? "auth.signin_link" : "auth.create_link")}</button></p></div></div></section></div>`;
    this.bindForm(isRegister, preserved);
  },

  bindForm(isRegister, preserved) {
    const gate = document.getElementById("authGate");
    const username = document.getElementById("username");
    const password = document.getElementById("password");
    const confirm = document.getElementById("confirm");
    const age = document.getElementById("age");
    const submit = document.getElementById("submit");
    const error = document.getElementById("formError");
    username.value = preserved.username || "";
    if (age) age.value = preserved.age || "";
    password.value = preserved.password || "";
    if (confirm) confirm.value = preserved.confirm || "";
    const I = window.NammaListI18n;
    const update = () => {
      const userOk = /^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(username.value);
      const passOk = password.value.length >= 8;
      const confirmOk = !isRegister || (confirm.value.length > 0 && confirm.value === password.value);
      const ageValue = Number(age?.value);
      const ageOk = !isRegister || (age.value !== "" && Number.isInteger(ageValue) && ageValue >= 15 && ageValue <= 120);
      [[username, userOk], [password, passOk], ...(isRegister ? [[confirm, confirmOk], [age, ageOk]] : [])].forEach(([input, valid]) => {
        const touched = input.value.length > 0;
        input.closest(".control").classList.toggle("valid", valid && touched);
        input.closest(".control").classList.toggle("invalid", !valid && touched);
      });
      if (isRegister) {
        const rules = { length: password.value.length >= 8, case: /[a-z]/.test(password.value) && /[A-Z]/.test(password.value), number: /\d/.test(password.value), symbol: /[^A-Za-z0-9]/.test(password.value) };
        Object.entries(rules).forEach(([key, value]) => gate.querySelector(`[data-rule="${key}"]`).classList.toggle("ok", value));
        const score = Object.values(rules).filter(Boolean).length;
        gate.querySelectorAll(".meter-bars i").forEach((bar, index) => bar.classList.toggle("on", index < score));
        gate.querySelector("#strengthLabel").textContent = score ? [I.t("auth.rule_len"), "Fair", "Good", "Strong"][score - 1] : I.t("auth.strength");
      }
      submit.disabled = !(userOk && passOk && confirmOk && ageOk);
    };
    [username, password, confirm, age].filter(Boolean).forEach((input) => input.addEventListener("input", () => { error.textContent = ""; update(); }));
    gate.querySelectorAll("[data-toggle]").forEach((button) => button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.toggle);
      const shown = input.type === "password";
      input.type = shown ? "text" : "password";
      button.setAttribute("aria-pressed", String(shown));
      button.setAttribute("aria-label", shown ? "Hide password" : "Show password");
    }));
    gate.querySelector("[data-switch]").addEventListener("click", () => this.render(isRegister ? "login" : "register", { username: username.value, age: age?.value }));
    gate.querySelectorAll("[data-lang]").forEach((button) => button.addEventListener("click", () => {
      I.setLang(button.dataset.lang);
      this.render(this.mode, { username: username.value, age: age?.value, password: password.value, confirm: confirm?.value });
    }));
    document.querySelectorAll("#authGate .lang-pill").forEach((button) => button.classList.toggle("active", button.dataset.lang === I.getLang()));
    document.querySelectorAll("#authGate .lang-pill").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.lang === I.getLang())));
    document.getElementById("authForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      error.textContent = "";
      try {
        if (isRegister) {
          const user = await window.NammaListAPI.register({ username: username.value.trim(), password: password.value, confirmPassword: confirm.value, age: age.value });
          try {
            await fetch("/api/v1/auth/me/language", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferred_language: I.getLang() }) });
            user.preferred_language = I.getLang();
          } catch { /* Registration remains successful if language persistence is temporarily unavailable. */ }
          gate.querySelector(".form-wrap").innerHTML = `<div class="success"><div class="success-mark">✓</div><h2>${this.escape(I.t("auth.welcome", { name: user.username }))}</h2><p class="subtitle">${I.t("auth.welcome_lead")}</p><button id="continue" class="cta" type="button">${I.t("auth.continue_cta")} <span aria-hidden="true">→</span></button></div>`;
          document.getElementById("continue").addEventListener("click", () => this.onAuthenticated?.(user));
        } else {
          const user = await window.NammaListAPI.login({ username: username.value.trim(), password: password.value });
          this.onAuthenticated?.(user);
        }
      } catch (err) {
        const lower = err.message.toLowerCase();
        error.textContent = lower.includes("already registered") ? I.t("err.username_taken") : lower.includes("invalid username") ? I.t("err.invalid_credentials") : lower.includes("passwords do not match") ? I.t("err.passwords_mismatch") : lower.includes("age") ? I.t("err.age_min") : err.message;
        update();
      }
    });
    update();
  },

  escape(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char]);
  }
};
