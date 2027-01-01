window.NammaListNavigation = {
        init() {
          const appShell = document.getElementById("appShell");
          const toggle = document.getElementById("sidebarToggle");
          const navItems = [...document.querySelectorAll(".nav-item")];

          toggle.addEventListener("click", () => {
            const collapsed = appShell.classList.toggle("collapsed");
            toggle.setAttribute("aria-expanded", String(!collapsed));
            toggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
            toggle.textContent = collapsed ? "»" : "«";
          });

          navItems.forEach((item) => {
            item.addEventListener("click", () => this.navigate(item.dataset.section));
          });
        },

        navigate(section) {
          window.NammaListState.activeSection = section;
          document.querySelectorAll(".nav-item").forEach((nav) => {
            const active = nav.dataset.section === section;
            nav.classList.toggle("active", active);
            if (active) nav.setAttribute("aria-current", "page");
            else nav.removeAttribute("aria-current");
          });
          document.getElementById("topbarTitle").textContent = section === "Dashboard" ? "NammaList Dashboard" : section;

          if (section === "Dashboard") window.NammaListDashboard.render();
          else if (section === "Shopping Lists") window.NammaListShoppingLists.render();
          else if (section === "Product Catalogue") window.NammaListCatalogue.render();
          else if (section === "Categories") window.NammaListCategories.render();
          else if (section === "Price History") window.NammaListPriceHistory.render();
          else if (section === "Purchase History") window.NammaListPurchaseHistory.render();
          else if (section === "Reports") window.NammaListReports.render();
          else if (section === "Settings") this.renderSettings();
        },

        renderSettings() {
          const t = (key) => window.NammaListI18n.t(key);
          const main = document.getElementById("mainContent");
          main.innerHTML = `
            <div class="page-heading"><div><h2>${t("account.title")}</h2><p>${t("account.subtitle")}</p></div></div>
            <section class="table-card account-card">
              <h3>${t("account.language_title")}</h3><p>${t("account.language_help")}</p>
              <label for="accountLanguage">${t("account.language_label")}</label>
              <div class="toolbar-actions"><select id="accountLanguage" class="filter-select" aria-label="${t("account.language_label")}"></select><button type="button" class="button primary" id="saveAccountLanguage">${t("account.save_language")}</button></div>
            </section>
            <section class="table-card account-card">
              <h3>${t("account.password_title")}</h3><p>${t("account.password_help")}</p>
              <form id="changePasswordForm" class="account-form">
                <label>${t("account.current_password")}<input name="currentPassword" type="password" autocomplete="current-password" required minlength="8"></label>
                <label>${t("account.new_password")}<input name="newPassword" type="password" autocomplete="new-password" required minlength="8"></label>
                <label>${t("account.confirm_password")}<input name="confirmPassword" type="password" autocomplete="new-password" required minlength="8"></label>
                <button class="button primary" type="submit">${t("account.change_password")}</button>
              </form>
            </section>
            <section class="table-card account-card">
              <h3>${t("account.export_title")}</h3><p>${t("account.export_help")}</p>
              <div class="toolbar-actions"><button type="button" class="button secondary" data-export="json">${t("account.export_json")}</button><button type="button" class="button secondary" data-export="csv">${t("account.export_csv")}</button></div>
            </section>
            <section class="table-card account-card danger-zone">
              <h3>${t("account.delete_title")}</h3><p>${t("account.delete_help")}</p>
              <form id="deleteAccountForm" class="account-form"><label>${t("account.password_label")}<input name="password" type="password" autocomplete="current-password" required minlength="8"></label><button class="button danger" type="submit">${t("account.delete_button")}</button></form>
            </section>`;
          const select = main.querySelector("#accountLanguage");
          const languageLabels = { en: "English", kn: "ಕನ್ನಡ", hi: "हिन्दी", ta: "தமிழ்" };
          for (const lang of window.NammaListI18n.SUPPORTED) {
            const option = document.createElement("option");
            option.value = lang;
            option.textContent = languageLabels[lang];
            option.selected = lang === window.NammaListI18n.getLang();
            select.append(option);
          }
          main.querySelector("#saveAccountLanguage").addEventListener("click", async () => {
            try {
              const updated = await window.NammaListAPI.updatePreferredLanguage(select.value);
              window.NammaListI18n.setLang(updated.preferred_language);
              window.NammaListApp.currentUser = updated;
              window.NammaListApp.syncLanguageUI(updated.preferred_language);
              this.navigate("Settings");
              window.NammaListApp.setTopbarTitle("Settings");
            } catch (error) { window.NammaListUI.showToast(error.message); }
          });
          main.querySelector("#changePasswordForm").addEventListener("submit", async (event) => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(event.currentTarget));
            try {
              await window.NammaListAPI.changePassword(values);
              event.currentTarget.reset();
              window.NammaListUI.showToast(t("account.password_changed"));
            } catch (error) { window.NammaListUI.showToast(error.message); }
          });
          main.querySelectorAll("[data-export]").forEach((button) => button.addEventListener("click", async () => {
            try {
              const format = button.dataset.export;
              const blob = await window.NammaListAPI.exportMyData(format);
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = `nammalist-account-data.${format}`;
              link.click();
              URL.revokeObjectURL(url);
            } catch (error) { window.NammaListUI.showToast(error.message); }
          }));
          main.querySelector("#deleteAccountForm").addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!window.confirm(t("account.delete_confirm"))) return;
            const password = new FormData(event.currentTarget).get("password");
            try {
              await window.NammaListAPI.deleteAccount(password);
              document.getElementById("appShell").hidden = true;
              document.getElementById("appShell").style.display = "none";
              document.getElementById("authGate").hidden = false;
              window.NammaListAuth.render("register");
            } catch (error) { window.NammaListUI.showToast(error.message); }
          });
        }
      };
