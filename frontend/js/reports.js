window.NammaListReports = {
  requestId: 0,

  t(key) { return window.NammaListI18n.t(`reports.${key}`); },

  money(paise) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" })
      .format((Number(paise) || 0) / 100);
  },

  escape(value) { return window.NammaListRules.escapeHTML(String(value ?? "")); },

  async render() {
    const main = document.getElementById("mainContent");
    const requestId = ++this.requestId;
    main.innerHTML = `<section class="table-card" aria-busy="true"><div class="card-header"><h2>${this.t("title")}</h2></div><div class="empty-state"><p>${this.t("loading")}</p></div></section>`;
    try {
      const [lists, purchases, categories, products, prices] = await Promise.all([
        window.NammaListAPI.listShoppingLists(),
        window.NammaListAPI.listPurchases(),
        window.NammaListAPI.listCategories(),
        window.NammaListAPI.listProducts(),
        window.NammaListAPI.listPriceRecords()
      ]);
      if (requestId !== this.requestId || window.NammaListState.activeSection !== "Reports") return;
      this.renderData({ lists, purchases, categories, products, prices });
    } catch (error) {
      if (requestId !== this.requestId || window.NammaListState.activeSection !== "Reports") return;
      main.innerHTML = `<section class="table-card"><div class="error-state"><div class="error-state-inner"><div class="error-icon" aria-hidden="true">!</div><h2>${this.t("error_title")}</h2><p>${this.escape(error.message || this.t("error_sub"))}</p><button class="button primary" id="reportsRetry" type="button">${this.t("retry")}</button></div></div></section>`;
      document.getElementById("reportsRetry").addEventListener("click", () => this.render());
    }
  },

  renderData(data) {
    const main = document.getElementById("mainContent");
    const { lists, categories, products } = data;
    const state = window.NammaListState.reports;
    const purchases = data.purchases.filter((purchase) => (!state.dateFrom || purchase.purchaseDate >= state.dateFrom)
      && (!state.dateTo || purchase.purchaseDate <= state.dateTo));
    const prices = data.prices.filter((record) => (!state.dateFrom || record.recordedDate >= state.dateFrom)
      && (!state.dateTo || record.recordedDate <= state.dateTo));
    const completedLists = lists.filter((list) => String(list.status).toLowerCase() === "completed").length;
    const activeLists = lists.filter((list) => String(list.status).toLowerCase() === "active").length;
    const spendPaise = purchases.reduce((sum, purchase) => sum + (Number(purchase.totalPaidPaise) || 0), 0);
    const averagePaise = purchases.length ? Math.round(spendPaise / purchases.length) : 0;
    const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
    const productNames = new Map(products.map((product) => [product.id, product.name]));
    const categoryTotals = new Map();
    const productTotals = new Map();
    purchases.forEach((purchase) => (purchase.items || []).forEach((item) => {
      const categoryName = item.categoryName || categoryNames.get(item.categoryId) || this.t("uncategorized");
      const productName = item.productName || productNames.get(item.productId) || this.t("unknown_product");
      categoryTotals.set(categoryName, (categoryTotals.get(categoryName) || 0) + (Number(item.actualPaidPaise) || 0));
      const current = productTotals.get(productName) || { count: 0, spend: 0 };
      current.count += 1;
      current.spend += Number(item.actualPaidPaise) || 0;
      productTotals.set(productName, current);
    }));
    const topCategories = [...categoryTotals].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topProducts = [...productTotals].sort((a, b) => b[1].count - a[1].count || b[1].spend - a[1].spend).slice(0, 5);
    const recentPurchases = [...purchases].sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate)).slice(0, 8);
    const noRecords = lists.length + purchases.length + categories.length + products.length + prices.length === 0;
    const metric = (label, value) => `<article class="summary-card report-kpi"><div class="summary-copy"><span>${label}</span><strong>${value}</strong></div></article>`;
    const tableRows = (rows, emptyText, renderRow, headers) => rows.length
      ? `<table class="data-table"><thead><tr>${headers.map((header) => `<th${header.numeric ? ' class="num"' : ""}>${header.label}</th>`).join("")}</tr></thead><tbody>${rows.map(renderRow).join("")}</tbody></table>`
      : `<div class="empty-state"><p>${emptyText}</p></div>`;

    main.innerHTML = `
      <section class="reports-heading"><div><h2>${this.t("title")}</h2><p>${this.t("subtitle")}</p></div></section>
      <section class="table-card" style="margin-bottom:16px"><div class="module-toolbar"><div class="toolbar-filters">
        <span class="filter-label">${this.t("date_range")}</span>
        <input id="reportsFrom" class="filter-input filter-date" type="date" value="${this.escape(state.dateFrom)}" aria-label="${this.t("date_from")}">
        <input id="reportsTo" class="filter-input filter-date" type="date" value="${this.escape(state.dateTo)}" aria-label="${this.t("date_to")}">
        <button type="button" class="button sm secondary" id="reportsAll">${this.t("all_data")}</button>
      </div><div class="toolbar-actions"><button type="button" class="button primary" id="reportsExport">${this.t("export_csv")}</button></div></div></section>
      ${noRecords ? `<section class="table-card"><div class="empty-state"><div class="empty-state-inner"><h3>${this.t("no_records_title")}</h3><p>${this.t("no_records_sub")}</p><button class="button primary" id="reportsCreateList" type="button">${this.t("create_list")}</button></div></div></section>` : `
      <section class="summary-grid reports-metrics">
        ${metric(this.t("total_spend"), this.money(spendPaise))}
        ${metric(this.t("completed_trips"), purchases.length)}
        ${metric(this.t("avg_trip"), this.money(averagePaise))}
        ${metric(this.t("active_lists"), `${activeLists} / ${completedLists}`)}
      </section>
      <div class="reports-grid">
        <section class="table-card"><div class="card-header"><h3>${this.t("top_categories")}</h3></div>
          ${tableRows(topCategories, purchases.length ? this.t("no_categories") : this.t("empty_sub"), ([name, total]) => `<tr><td>${this.escape(name)}</td><td class="num">${this.money(total)}</td></tr>`, [{ label: "Category" }, { label: this.t("spend"), numeric: true }])}
        </section>
        <section class="table-card"><div class="card-header"><h3>${this.t("top_items")}</h3></div>
          ${tableRows(topProducts, purchases.length ? this.t("no_items") : this.t("empty_sub"), ([name, info]) => `<tr><td>${this.escape(name)}</td><td class="num">${info.count}</td><td class="num">${this.money(info.spend)}</td></tr>`, [{ label: "Item" }, { label: "Qty", numeric: true }, { label: this.t("spend"), numeric: true }])}
        </section>
        <section class="table-card"><div class="card-header"><h3>${this.t("recent_trips")}</h3></div>
          ${recentPurchases.length ? `<table class="data-table"><thead><tr><th>${this.t("trip")}</th><th>${this.t("date")}</th><th class="num">${this.t("spend")}</th></tr></thead><tbody>${recentPurchases.map((purchase) => `<tr><td>${this.escape(purchase.tripName || purchase.shopName || this.t("completed_trip"))}</td><td>${this.escape(purchase.purchaseDate)}</td><td class="num">${this.money(purchase.totalPaidPaise)}</td></tr>`).join("")}</tbody></table>` : `<div class="empty-state"><p>${this.t("empty_sub")}</p></div>`}
        </section>
        <section class="table-card"><div class="card-header"><h3>${this.t("price_records")}</h3><span class="card-note">${prices.length}</span></div>
          ${prices.length ? `<table class="data-table"><thead><tr><th>${this.t("product")}</th><th>${this.t("date")}</th><th class="num">${this.t("price")}</th></tr></thead><tbody>${prices.slice().sort((a, b) => b.recordedDate.localeCompare(a.recordedDate)).slice(0, 8).map((record) => `<tr><td>${this.escape(record.productName)}</td><td>${this.escape(record.recordedDate)}</td><td class="num">${this.money(record.pricePaise)}</td></tr>`).join("")}</tbody></table>` : `<div class="empty-state"><p>${this.t("no_prices")}</p></div>`}
        </section>
      </div>`}`;
    document.getElementById("reportsCreateList")?.addEventListener("click", () => window.NammaListNavigation.navigate("Shopping Lists"));
    document.getElementById("reportsFrom")?.addEventListener("change", (event) => { state.dateFrom = event.target.value; this.renderData(data); });
    document.getElementById("reportsTo")?.addEventListener("change", (event) => { state.dateTo = event.target.value; this.renderData(data); });
    document.getElementById("reportsAll")?.addEventListener("click", () => { state.dateFrom = ""; state.dateTo = ""; this.renderData(data); });
    document.getElementById("reportsExport")?.addEventListener("click", () => {
      const rows = [
        ...purchases.map((purchase) => [this.t("completed_trip"), purchase.tripName || purchase.shopName || "", purchase.purchaseDate, 1, (Number(purchase.totalPaidPaise) / 100).toFixed(2)]),
        ...topCategories.map(([name, total]) => [this.t("top_categories"), name, "", "", (total / 100).toFixed(2)])
      ];
      window.NammaListRules.downloadCSV(`nammalist-report-${new Date().toISOString().slice(0, 10)}.csv`, window.NammaListRules.buildCSV([this.t("report_type"), this.t("label"), this.t("date"), this.t("count"), this.t("spend")], rows));
    });
  }
};
