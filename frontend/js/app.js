window.NammaListApp = {
        async init() {
          const shell = document.getElementById("appShell");
          const gate = document.getElementById("authGate");
          shell.hidden = true;
          shell.style.display = "none";
          window.NammaListAuth.onAuthenticated = (user) => this.enterApp(user);
          this.bindLanguageDropdown();
          document.getElementById("logoutButton").addEventListener("click", async () => {
            try {
              await window.NammaListAPI.logout();
              shell.hidden = true;
              shell.style.display = "none";
              gate.hidden = false;
              window.NammaListAuth.render("login");
            } catch (err) {
              window.NammaListUI.showToast(err.message);
            }
          });
          try {
            const user = await window.NammaListAPI.getMe();
            if (user) {
              this.enterApp(user);
              return;
            }
          } catch (err) {
            window.NammaListUI.showToast(err.message);
          }
          shell.hidden = true;
          gate.hidden = false;
          window.NammaListAuth.render("register");
        },

        enterApp(user) {
          this.currentUser = user;
          window.NammaListI18n.setLang(user.preferred_language || window.NammaListI18n.getLang());
          this.syncLanguageUI(window.NammaListI18n.getLang());
          document.getElementById("authGate").hidden = true;
          document.getElementById("appShell").hidden = false;
          document.getElementById("appShell").style.removeProperty("display");
          const name = user.username;
          document.querySelector(".profile-copy strong").textContent = name;
          document.querySelector(".avatar").textContent = name.slice(0, 2).toUpperCase();
          document.getElementById("profileInfo").textContent = `Username: ${name} (Age ${user.age})`;
          window.NammaListNavigation.init();
          if (!this.topbarBound) {
            document.querySelectorAll(".nav-item[data-section]").forEach((item) => item.addEventListener("click", () => this.setTopbarTitle(item.dataset.section)));
            this.topbarBound = true;
          }
          window.NammaListSearch.init();
          window.NammaListUIStates.init();
          this.bindDialogs();
          window.NammaListNavigation.navigate("Dashboard");
          this.setTopbarTitle("Dashboard");
        },

        syncLanguageUI(lang) {
          const labels = window.NammaListI18n.LABELS || {};
          document.getElementById("langCurrentLabel").textContent = labels[lang] || "English";
          document.querySelectorAll(".lang-option").forEach((option) => {
            const selected = option.dataset.lang === lang;
            option.classList.toggle("is-active", selected);
            option.setAttribute("aria-selected", selected ? "true" : "false");
          });
        },

        bindLanguageDropdown() {
          const dropdown = document.getElementById("langDropdown");
          const trigger = document.getElementById("langTrigger");
          const menu = document.getElementById("langMenu");
          const closeMenu = () => {
            menu.hidden = true;
            dropdown.classList.remove("is-open");
            trigger.setAttribute("aria-expanded", "false");
          };
          trigger.addEventListener("click", () => {
            const opening = menu.hidden;
            menu.hidden = !opening;
            dropdown.classList.toggle("is-open", opening);
            trigger.setAttribute("aria-expanded", opening ? "true" : "false");
          });
          document.addEventListener("click", (event) => {
            if (!dropdown.contains(event.target)) closeMenu();
          });
          document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") closeMenu();
          });
          menu.querySelectorAll(".lang-option").forEach((option) => {
            option.addEventListener("click", () => {
              const lang = option.dataset.lang;
              this.syncLanguageUI(lang);
              closeMenu();
              const currentPage = window.NammaListState.activeSection || window.NammaListState.currentPage || "Dashboard";
              window.NammaListI18n.setLang(lang, () => {
                window.NammaListI18n.applyStatic();
                window.NammaListNavigation.navigate(currentPage);
                this.setTopbarTitle(currentPage);
              });
              fetch("/api/v1/auth/me/language", {
                method: "PATCH",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ preferred_language: lang })
              }).catch((err) => window.NammaListUI.showToast(err.message));
            });
          });
        },

        setTopbarTitle(page) {
          const keys = {
            Dashboard: "topbar.dashboard_title",
            "Shopping Lists": "nav.lists",
            "Product Catalogue": "nav.catalogue",
            Categories: "nav.categories",
            "Price History": "nav.prices",
            "Purchase History": "nav.purchases",
            Reports: "nav.reports",
            Settings: "nav.settings"
          };
          document.getElementById("topbarTitle").textContent = window.NammaListI18n.t(keys[page] || "app.name");
        },

        getGreetingPeriod(date) {
          const h = date.getHours();
          if (h < 12) return "morning";
          if (h < 17) return "afternoon";
          return "evening";
        },

        bindDialogs() {
          document.getElementById("actionCancel").addEventListener("click", () => window.NammaListUI.closeDialog());
          document.getElementById("actionForm").addEventListener("submit", (e) => {
            e.preventDefault();
            if (typeof window.NammaListUI.dialogAction === "function") window.NammaListUI.dialogAction();
          });
        }
      };

document.addEventListener("DOMContentLoaded", () => window.NammaListApp.init());
