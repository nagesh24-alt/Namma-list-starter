window.NammaListDashboard = {
        async render() {
          const R = window.NammaListRules;
          const P = window.NammaListDataProvider;
          let lists = null;
          let listError = null;
          try {
            lists = await window.NammaListAPI.listShoppingLists();
          } catch (error) {
            listError = error;
            window.NammaListUI.showToast(`Unable to load shopping lists: ${error.message}`);
          }
          const products = P.listProducts().filter((p) => p.status === "Active");
          const categories = P.listCategories().filter((c) => c.status === "Active");
          const prices = P.listPriceRecords();
          const purchases = P.listPurchases();
          const activeLists = lists ? lists.filter((l) => l.status === "Active").length : "—";
          const customer = P.getCustomer();
          const period = window.NammaListApp.getGreetingPeriod(new Date());

          const main = document.getElementById("mainContent");
          main.innerHTML = `
            <section class="welcome-row">
              <div>
                <h2 id="dashboardGreeting">Good ${period}, ${R.escapeHTML(customer.name)}</h2>
                <p id="welcomeSubtitle">Manage your shopping lists and everyday expenses.</p>
              </div>
              <div class="welcome-actions">
                <div class="demo-menu-wrap">
                  <button class="button demo-button" id="demoMenuButton" type="button" aria-haspopup="true" aria-controls="demoMenu" aria-expanded="false">Demo states ▾</button>
                  <div class="demo-menu" id="demoMenu" role="menu" hidden>
                    <button type="button" role="menuitem" data-demo="dashboard">Main dashboard</button>
                    <button type="button" role="menuitem" data-demo="collapsed">Collapsed sidebar</button>
                    <button type="button" role="menuitem" data-demo="empty">Empty dashboard</button>
                    <button type="button" role="menuitem" data-demo="loading">Loading dashboard</button>
                    <button type="button" role="menuitem" data-demo="error">Backend error</button>
                    <button type="button" role="menuitem" data-demo="search">Search no results</button>
                  </div>
                </div>
                <button class="button primary" id="createListButton" type="button"><span aria-hidden="true">＋</span> Create Shopping List</button>
              </div>
            </section>
            <section class="summary-grid" id="summaryGrid" aria-label="Dashboard summary"></section>
            <section class="dashboard-grid" id="dashboardGrid"></section>
          `;

          document.getElementById("summaryGrid").innerHTML = [
            ["▦", "Total Shopping Lists", lists ? lists.length : "—", "In your passbook", ""],
            ["✓", "Active Shopping Lists", activeLists, "Not yet completed", "highlight"],
            ["◇", "Products in Catalogue", products.length, `Across ${categories.length} active categories`, ""],
            ["▣", "Completed Purchases", purchases.length, "Recorded actual trips", ""]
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

          window.NammaListUIStates.bindDemoMenu();
          document.getElementById("createListButton").addEventListener("click", () => window.NammaListShoppingLists.openCreateDialog());
          document.querySelector("[data-dash-retry]")?.addEventListener("click", () => this.render());
          this.bindGridActions();
        },

        shoppingTableMarkup(lists, error = null) {
          const R = window.NammaListRules;
          if (error) return `<div class="card-header"><h3>Recent Shopping Lists</h3></div>
            <div class="error-state"><div class="error-state-inner"><div class="error-icon">!</div>
              <h4>Shopping lists unavailable</h4><p>${R.escapeHTML(error.message)}</p>
              <button class="button primary" type="button" data-dash-retry>Retry</button>
            </div></div>`;
          if (!lists.length) return `<div class="card-header"><h3>Recent Shopping Lists</h3></div>
            <div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">☷</div><h4>No shopping lists yet</h4><p>Create a list to plan your next shopping trip.</p><button class="button primary" type="button" data-dash-action="create">Create Shopping List</button></div></div>`;
          return `
            <div class="card-header">
              <h3>Recent Shopping Lists</h3>
              <span class="card-note">Estimated totals only; actual spending is tracked separately.</span>
              <button class="view-all" type="button" data-dash-nav="Shopping Lists">View all</button>
            </div>
            <table class="data-table">
              <thead><tr><th>Shopping List</th><th class="num">Items</th><th class="num">Estimated Total</th><th>Created Date</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>${lists.map((list) => `
                <tr>
                  <td><strong>${R.escapeHTML(list.name)}</strong></td>
                  <td class="num">${list.items.length}</td>
                  <td class="num">${R.formatPaise(R.calcEstimatedTotalPaise(list))}</td>
                  <td>${R.formatDate(list.createdDate)}</td>
                  <td><span class="status-badge status-${list.status.toLowerCase()}">${list.status}</span></td>
                  <td>
                    <button class="action-link" type="button" data-dash-open-list="${list.id}">Open</button>
                  </td>
                </tr>`).join("")}</tbody>
            </table>`;
        },

        priceTableMarkup(records) {
          const R = window.NammaListRules;
          return `
            <div class="card-header">
              <h3>Recent Price Records</h3>
              <span class="card-note">Prices are entered by you. These are never live or verified market prices.</span>
              <button class="view-all" type="button" data-dash-nav="Price History">View all</button>
            </div>
            ${!records.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">◇</div><h4>No price records yet</h4><p>Record a price you were quoted or estimated.</p><button class="button primary" type="button" data-dash-action="price">Record Product Price</button></div></div>` : `
            <table class="data-table">
              <thead><tr><th>Product</th><th>Qty / Unit</th><th class="num">Recorded Price</th><th>Price Source</th><th>Shop Name</th><th>Recorded Date</th></tr></thead>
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
          const items = [
            ["create", "＋", "Create Shopping List", "Start a list for your next trip"],
            ["product", "◇", "Add New Product", "Add an item to your catalogue"],
            ["price", "⌑", "Record Product Price", "Note a quoted or estimated price"],
            ["history", "◷", "View Purchase History", "See completed purchases & reuse lists"]
          ];
          return `<article class="quick-actions-card"><div class="card-header"><h3>Quick Actions</h3></div>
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
