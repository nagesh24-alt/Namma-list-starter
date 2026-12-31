window.NammaListPurchaseHistory = {
  _purchases: [],

  async render() {
    const st = window.NammaListState.purchases;
    if (st.detailId) {
      await this.renderDetail(st.detailId);
      return;
    }

    const R = window.NammaListRules;
    const UI = window.NammaListUI;
    const main = document.getElementById("mainContent");
    try {
      this._purchases = await window.NammaListAPI.listPurchases();
    } catch (err) {
      UI.showToast(err.message);
      main.innerHTML = `<section class="table-card"><div class="error-state"><div class="error-state-inner"><div class="error-icon">!</div><h4>Purchase History unavailable</h4><p>${R.escapeHTML(err.message)}</p><button class="button primary" type="button" id="retryPurchases">Retry</button></div></div></section>`;
      document.getElementById("retryPurchases").addEventListener("click", () => this.render());
      return;
    }

    const q = st.search.trim().toLowerCase();
    let filtered = this._purchases.filter((purchase) => {
      const matchFrom = !st.dateFrom || purchase.purchaseDate >= st.dateFrom;
      const matchTo = !st.dateTo || purchase.purchaseDate <= st.dateTo;
      const matchQuery = !q || purchase.tripName.toLowerCase().includes(q)
        || (purchase.shopName || "").toLowerCase().includes(q)
        || purchase.items.some((item) => item.productName.toLowerCase().includes(q));
      return matchFrom && matchTo && matchQuery;
    });
    filtered = UI.sortRows(filtered, st.sortBy, st.sortDir, {
      purchaseDate: (purchase) => purchase.purchaseDate,
      tripName: (purchase) => purchase.tripName.toLowerCase(),
      items: (purchase) => purchase.items.length,
      total: (purchase) => R.calcPurchaseTotalPaise(purchase)
    });

    const pageInfo = UI.paginate(filtered, st);
    main.innerHTML = `
      ${UI.demoBanner("Purchase History — showing completed purchase snapshots saved in MongoDB.")}
      <section class="table-card">
        <div class="module-toolbar"><div class="toolbar-filters">
          <input id="purSearch" class="filter-input" type="search" value="${R.escapeHTML(st.search)}" placeholder="Search by product, trip, or shop..." aria-label="Search purchase history">
          <input id="purFrom" class="filter-input filter-date" type="date" value="${st.dateFrom}" aria-label="From date">
          <input id="purTo" class="filter-input filter-date" type="date" value="${st.dateTo}" aria-label="To date">
        </div></div>
        ${!pageInfo.items.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">◤</div><h4>No completed purchases found</h4><p>Complete a shopping list with purchased items to record a purchase here.</p></div></div>` : `
        <table class="data-table"><thead><tr>
          ${UI.sortHeader("Purchase Date", "purchaseDate", st)}
          ${UI.sortHeader("Trip / List Name", "tripName", st)}
          <th>Shop</th>
          ${UI.sortHeader("Items Bought", "items", st, true)}
          ${UI.sortHeader("Actual Spending", "total", st, true)}
          <th>Actions</th>
        </tr></thead><tbody>
          ${pageInfo.items.map((purchase) => `
            <tr>
              <td>${R.formatDate(purchase.purchaseDate)}</td>
              <td><strong>${R.escapeHTML(purchase.tripName)}</strong></td>
              <td>${purchase.shopName ? R.escapeHTML(purchase.shopName) : "—"}</td>
              <td class="num">${purchase.items.length}</td>
              <td class="num"><strong>${R.formatPaise(R.calcPurchaseTotalPaise(purchase))}</strong></td>
              <td><div class="row-actions">
                <button type="button" class="action-link" data-view-pur="${purchase.id}">Detail</button>
                <button type="button" class="action-link" data-reuse-pur="${purchase.id}">Reuse as List</button>
              </div></td>
            </tr>`).join("")}
        </tbody></table>`}
        ${UI.paginationMarkup(pageInfo, st)}
      </section>`;

    document.getElementById("purSearch").addEventListener("input", async (event) => { st.search = event.target.value; st.page = 1; await this.render(); });
    document.getElementById("purFrom").addEventListener("change", async (event) => { st.dateFrom = event.target.value; st.page = 1; await this.render(); });
    document.getElementById("purTo").addEventListener("change", async (event) => { st.dateTo = event.target.value; st.page = 1; await this.render(); });
    main.querySelectorAll("[data-view-pur]").forEach((button) => button.addEventListener("click", async () => { st.detailId = button.dataset.viewPur; await this.render(); }));
    main.querySelectorAll("[data-reuse-pur]").forEach((button) => button.addEventListener("click", () => this.reuseList(button.dataset.reusePur)));
    UI.bindTableControls(main, st, () => this.render());
  },

  async renderDetail(purchaseId) {
    const R = window.NammaListRules;
    const UI = window.NammaListUI;
    let purchase;
    try {
      purchase = this._purchases.find((item) => item.id === purchaseId);
      if (!purchase) {
        purchase = await window.NammaListAPI.getPurchase(purchaseId);
        this._purchases.push(purchase);
      }
    } catch (err) {
      UI.showToast(err.message);
      window.NammaListState.purchases.detailId = null;
      await this.render();
      return;
    }

    const total = R.calcPurchaseTotalPaise(purchase);
    const main = document.getElementById("mainContent");
    main.innerHTML = `
      <div class="detail-header"><div class="detail-title-group">
        <button type="button" class="button secondary sm" id="backToPurBtn">← Back to Purchase History</button>
        <h2>${R.escapeHTML(purchase.tripName)}</h2>
        <span class="status-badge status-completed">Completed Purchase</span>
      </div><button type="button" class="button primary" id="detailReuseBtn">Reuse as New Shopping List</button></div>
      <section class="table-card" style="margin-bottom:16px"><div class="meta-grid">
        <div class="meta-item"><span>Purchase Date</span><strong>${R.formatDate(purchase.purchaseDate)}</strong></div>
        <div class="meta-item"><span>Shop</span><strong>${R.escapeHTML(purchase.shopName || "Not specified")}</strong></div>
        <div class="meta-item"><span>Total Actual Spending</span><strong>${R.formatPaise(total)}</strong></div>
      </div><table class="data-table">
        <thead><tr><th>Product (Snapshot)</th><th>Category (Snapshot)</th><th class="num">Purchased Qty</th><th>Unit</th><th class="num">Actual Paid</th></tr></thead>
        <tbody>${purchase.items.map((item) => `<tr><td><strong>${R.escapeHTML(item.productName)}</strong></td><td>${R.escapeHTML(item.categoryName)}</td><td class="num">${item.quantity}</td><td>${R.escapeHTML(item.unit)}</td><td class="num"><strong>${R.formatPaise(item.actualPaidPaise)}</strong></td></tr>`).join("")}</tbody>
      </table></section>`;
    document.getElementById("backToPurBtn").addEventListener("click", async () => { window.NammaListState.purchases.detailId = null; await this.render(); });
    document.getElementById("detailReuseBtn").addEventListener("click", () => this.reuseList(purchase.id));
  },

  async reuseList(purchaseId) {
    const UI = window.NammaListUI;
    try {
      let purchase = this._purchases.find((item) => item.id === purchaseId);
      if (!purchase) {
        purchase = await window.NammaListAPI.getPurchase(purchaseId);
        this._purchases.push(purchase);
      }
      const newList = await window.NammaListAPI.createShoppingList({
        name: `${purchase.tripName} (Reuse)`,
        notes: `Reused from purchase on ${purchase.purchaseDate}`
      });
      for (const item of purchase.items) {
        await window.NammaListAPI.addListItem(newList.id, {
          productId: item.productId || null,
          productName: item.productName,
          categoryId: null,
          quantity: item.quantity,
          unit: item.unit,
          estimatedUnitPaise: 0
        });
      }
      UI.showToast(`Created draft list "${newList.name}" from previous purchase.`);
      window.NammaListState.lists.detailId = newList.id;
      window.NammaListNavigation.navigate("Shopping Lists");
    } catch (err) {
      UI.showToast(err.message);
    }
  }
};

/* =========================================================================
 * 12. MODULE 6: REPORTS
 * ========================================================================= */
