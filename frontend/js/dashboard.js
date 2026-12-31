window.NammaListDashboard = {
        async render() {
          const R = window.NammaListRules;
          const I = window.NammaListI18n;
          const t = (key, params) => I.t(key, params);
          let lists = [];
          let purchases = [];
          let products = [];
          let categories = [];
          let prices = [];
          let listError = null;
          try {
            [lists, purchases, products, categories, prices] = await Promise.all([
              window.NammaListAPI.listShoppingLists(),
              window.NammaListAPI.listPurchases(),
              window.NammaListAPI.listProducts(),
              window.NammaListAPI.listCategories(),
              window.NammaListAPI.listPriceRecords()
            ]);
          } catch (err) {
            listError = err;
            window.NammaListUI.showToast(err.message);
          }
          products = products.filter((p) => p.status === "Active");
          categories = categories.filter((c) => c.status === "Active");
          const activeLists = lists ? lists.filter((l) => l.status === "Active").length : "—";
          const name = window.NammaListApp.currentUser?.username || "Customer";
          const period = window.NammaListApp.getGreetingPeriod(new Date());
          const greetingKey = period === "morning" ? "dash.good_morning" : period === "afternoon" ? "dash.good_afternoon" : "dash.good_evening";

          const main = document.getElementById("mainContent");
          main.innerHTML = `
            <section class="welcome-row">
              <div>
                <h2 id="dashboardGreeting">${R.escapeHTML(t(greetingKey, { name }))}</h2>
                <p id="welcomeSubtitle">${t("dash.subtitle")}</p>
              </div>
              <div class="welcome-actions">
                <button class="button primary" id="createListButton" type="button">${t("dash.create_list")}</button>
              </div>
            </section>
            <section class="summary-grid" id="summaryGrid" aria-label="Dashboard summary"></section>
            <section class="dashboard-grid" id="dashboardGrid"></section>
          `;

          document.getElementById("summaryGrid").innerHTML = [
            ["▦", t("dash.total_lists"), lists ? lists.length : "—", t("dash.in_passbook"), ""],
            ["✓", t("dash.active_lists"), activeLists, t("dash.not_completed"), "highlight"],
            ["◇", t("dash.products_catalogue"), products.length, t("dash.across_categories", { count: categories.length }), ""],
            ["▣", t("dash.completed_purchases"), purchases.length, t("dash.recorded_trips"), ""]
          ].map(([icon, label, value, note, extra]) => `
            <article class="summary-card ${extra}">
              <div class="summary-icon" aria-hidden="true">${icon}</div>
              <div class="summary-copy"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>
            </article>
          `).join("");

          document.getElementById("dashboardGrid").innerHTML = `
            <article class="table-card recent-lists-card">${this.shoppingTableMarkup(lists ? lists.slice(0, 6) : [], listError)}</article>
            ${this.quickActionsMarkup()}
            <article class="table-card recent-prices-card">${this.priceTableMarkup(prices.slice(0, 5))}</article>
          `;

          document.getElementById("createListButton").addEventListener("click", () => window.NammaListShoppingLists.openCreateDialog());
          document.querySelector("[data-dash-retry]")?.addEventListener("click", () => this.render());
          this.bindGridActions();
        },

        shoppingTableMarkup(lists, error = null) {
          const R = window.NammaListRules;
          const t = (key) => window.NammaListI18n.t(key);
          if (error) return `<div class="card-header"><h3>${t("dash.recent_lists")}</h3></div>
            <div class="error-state"><div class="error-state-inner"><div class="error-icon">!</div>
              <h4>${t("dash.lists_unavailable")}</h4><p>${R.escapeHTML(error.message)}</p>
              <button class="button primary" type="button" data-dash-retry>${t("dash.retry")}</button>
            </div></div>`;
          if (!lists.length) return `<div class="card-header"><h3>${t("dash.recent_lists")}</h3></div>
            <div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">☷</div><h4>${t("dash.no_lists_title")}</h4><p>${t("dash.no_lists_sub")}</p><button class="button primary" type="button" data-dash-action="create">${t("dash.create_list_btn")}</button></div></div>`;
          return `
            <div class="card-header">
              <h3>${t("dash.recent_lists")}</h3>
              <span class="card-note">${t("dash.estimated_note")}</span>
              <button class="view-all" type="button" data-dash-nav="Shopping Lists">${t("dash.view_all")}</button>
            </div>
            <table class="data-table">
              <thead><tr><th>${t("dash.recent_lists")}</th><th class="num">${t("dash.items")}</th><th class="num">${t("dash.estimated_total")}</th><th>${t("dash.created_date")}</th><th>${t("dash.status")}</th><th>${t("dash.actions")}</th></tr></thead>
              <tbody>${lists.map((list) => `
                <tr>
                  <td><strong>${R.escapeHTML(list.name)}</strong></td>
                  <td class="num">${list.items.length}</td>
                  <td class="num">${R.formatPaise(R.calcEstimatedTotalPaise(list))}</td>
                  <td>${R.formatDate(list.createdDate)}</td>
                  <td><span class="status-badge status-${list.status.toLowerCase()}">${list.status}</span></td>
                  <td>
                    <button class="action-link" type="button" data-dash-open-list="${list.id}">${t("dash.open")}</button>
                  </td>
                </tr>`).join("")}</tbody>
            </table>`;
        },

        priceTableMarkup(records) {
          const R = window.NammaListRules;
          const t = (key) => window.NammaListI18n.t(key);
          return `
            <div class="card-header">
              <h3>${t("dash.recent_prices")}</h3>
              <span class="card-note">${t("dash.prices_note")}</span>
              <button class="view-all" type="button" data-dash-nav="Price History">${t("dash.view_all")}</button>
            </div>
            ${!records.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">◇</div><h4>${t("dash.no_prices_title")}</h4><p>${t("dash.no_prices_sub")}</p><button class="button primary" type="button" data-dash-action="price">${t("qa.record_price")}</button></div></div>` : `
            <table class="data-table">
              <thead><tr><th>${t("dash.product")}</th><th>${t("dash.qty_unit")}</th><th class="num">${t("dash.recorded_price")}</th><th>${t("dash.price_source")}</th><th>${t("dash.shop_name")}</th><th>${t("dash.recorded_date")}</th></tr></thead>
              <tbody>${records.map((rec) => `
                <tr>
                  <td><strong>${R.escapeHTML(rec.productName)}</strong></td>
                  <td>${rec.quantity} ${R.escapeHTML(rec.unit)}</td>
                  <td class="num"><strong>${R.formatPaise(rec.pricePaise)}</strong></td>
                  <td><span class="source-badge ${rec.source === "shopkeeper_quoted" ? "source-shop" : "source-estimate"}"><span class="source-dot"></span>${R.priceSourceLabel(rec.source)}</span></td>
                  <td>${rec.shopName ? R.escapeHTML(rec.shopName) : "—"}</td>
                  <td>${R.formatDate(rec.recordedDate)}</td>
                </tr>`).join("")}</tbody>
            </table>`}`;
        },

        quickActionsMarkup() {
          const t = (key) => window.NammaListI18n.t(key);
          const items = [
            ["create", "＋", t("qa.create_list"), t("qa.create_list_sub")],
            ["product", "◇", t("qa.add_product"), t("qa.add_product_sub")],
            ["price", "⌑", t("qa.record_price"), t("qa.record_price_sub")],
            ["history", "◷", t("qa.view_purchases"), t("qa.view_purchases_sub")]
          ];
          return `<article class="quick-actions-card"><div class="card-header"><h3>${t("dash.quick_actions")}</h3></div>
            <ul class="quick-list">${items.map(([a, i, t, s]) => `<li><button class="quick-action" type="button" data-dash-action="${a}"><span class="quick-icon" aria-hidden="true">${i}</span><span class="quick-copy"><strong>${t}</strong><small>${s}</small></span><span class="quick-arrow" aria-hidden="true">›</span></button></li>`).join("")}</ul>
          </article>`;
        },

        bindGridActions() {
          const grid = document.getElementById("dashboardGrid");
          grid.querySelectorAll("[data-dash-nav]").forEach((btn) => {
            btn.addEventListener("click", () => window.NammaListNavigation.navigate(btn.dataset.dashNav));
          });
          grid.querySelectorAll("[data-dash-open-list]").forEach((btn) => {
            btn.addEventListener("click", () => {
              window.NammaListState.lists.detailId = btn.dataset.dashOpenList;
              window.NammaListNavigation.navigate("Shopping Lists");
            });
          });
          grid.querySelectorAll("[data-dash-action]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const act = btn.dataset.dashAction;
              if (act === "create") window.NammaListShoppingLists.openCreateDialog(() => this.render());
              if (act === "product") window.NammaListCatalogue.openProductDialog(null, () => this.render());
              if (act === "price") window.NammaListPriceHistory.openPriceDialog(null, () => this.render());
              if (act === "history") window.NammaListNavigation.navigate("Purchase History");
            });
          });
        }
      };

      /* =========================================================================
       * 7. MODULE 1: SHOPPING LISTS
       * ========================================================================= */
