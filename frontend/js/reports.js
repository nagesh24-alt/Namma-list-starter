window.NammaListReports = {
        render() {
          const st = window.NammaListState.reports;
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;

          const purchases = P.listPurchases().filter((p) => {
            const mFrom = !st.dateFrom || p.purchaseDate >= st.dateFrom;
            const mTo = !st.dateTo || p.purchaseDate <= st.dateTo;
            return mFrom && mTo;
          });
          const prices = P.listPriceRecords().filter((r) => {
            const mFrom = !st.dateFrom || r.recordedDate >= st.dateFrom;
            const mTo = !st.dateTo || r.recordedDate <= st.dateTo;
            return mFrom && mTo;
          });

          // 1. Monthly Actual Spending
          const monthlyMap = {};
          purchases.forEach((p) => {
            const ym = p.purchaseDate.slice(0, 7);
            if (!monthlyMap[ym]) monthlyMap[ym] = { month: ym, trips: 0, items: 0, spendPaise: 0 };
            monthlyMap[ym].trips += 1;
            monthlyMap[ym].items += p.items.length;
            monthlyMap[ym].spendPaise += R.calcPurchaseTotalPaise(p);
          });
          const monthlyRows = Object.values(monthlyMap).sort((a, b) => b.month.localeCompare(a.month));

          // 2. Category-wise Spending
          const catMap = {};
          let grandTotalPaise = 0;
          purchases.forEach((p) => p.items.forEach((it) => {
            const c = it.categoryName || "Uncategorized";
            if (!catMap[c]) catMap[c] = { category: c, items: 0, spendPaise: 0 };
            catMap[c].items += 1;
            catMap[c].spendPaise += it.actualPaidPaise;
            grandTotalPaise += it.actualPaidPaise;
          }));
          const categoryRows = Object.values(catMap).sort((a, b) => b.spendPaise - a.spendPaise);

          // 3. Product Purchase Frequency
          const freqMap = {};
          purchases.forEach((p) => p.items.forEach((it) => {
            const k = it.productName;
            if (!freqMap[k]) freqMap[k] = { product: k, count: 0, totalQty: 0, unit: it.unit, spendPaise: 0, lastDate: p.purchaseDate };
            freqMap[k].count += 1;
            freqMap[k].totalQty += it.quantity;
            freqMap[k].spendPaise += it.actualPaidPaise;
            if (p.purchaseDate > freqMap[k].lastDate) freqMap[k].lastDate = p.purchaseDate;
          }));
          const freqRows = Object.values(freqMap).sort((a, b) => b.count - a.count || b.spendPaise - a.spendPaise);

          // 4. Historical Price Comparisons
          const priceMap = {};
          prices.forEach((r) => {
            const k = r.productName;
            if (!priceMap[k]) priceMap[k] = { product: k, unit: r.unit, quotes: [], estimates: [], all: [] };
            priceMap[k].all.push(r.pricePaise);
            if (r.source === "shopkeeper_quoted") priceMap[k].quotes.push(r);
            else priceMap[k].estimates.push(r);
          });
          const priceCompRows = Object.values(priceMap).sort((a, b) => b.all.length - a.all.length);

          const main = document.getElementById("mainContent");
          main.innerHTML = `
            ${UI.demoBanner("Demo Environment — reports are calculated strictly from recorded completed purchases and personal price logs. No fabricated analytics.", true)}
            <section class="table-card" style="margin-bottom:16px">
              <div class="module-toolbar">
                <div class="toolbar-filters">
                  <span class="filter-label">Date Range:</span>
                  <input id="repFrom" class="filter-input filter-date" type="date" value="${st.dateFrom}" aria-label="Report from date">
                  <input id="repTo" class="filter-input filter-date" type="date" value="${st.dateTo}" aria-label="Report to date">
                  <button type="button" class="button sm secondary" id="repLast30Btn">Last 30 Days</button>
                  <button type="button" class="button sm secondary" id="repAllBtn">All Recorded Data</button>
                </div>
                <div class="toolbar-actions">
                  <button type="button" class="button primary" id="exportCsvBtn">⤓ Export Spending CSV</button>
                </div>
              </div>
            </section>

            <div class="reports-grid">
              <section class="table-card">
                <div class="card-header"><h3>Monthly Actual Spending</h3><span class="card-note">Completed purchases only</span></div>
                ${!monthlyRows.length ? `<div class="empty-state"><p>No completed purchases in selected date range.</p></div>` : `
                <table class="data-table"><thead><tr><th>Month</th><th class="num">Trips</th><th class="num">Items</th><th class="num">Actual Spend</th></tr></thead>
                <tbody>${monthlyRows.map((m) => `<tr><td><strong>${m.month}</strong></td><td class="num">${m.trips}</td><td class="num">${m.items}</td><td class="num"><strong>${R.formatPaise(m.spendPaise)}</strong></td></tr>`).join("")}</tbody></table>`}
              </section>

              <section class="table-card">
                <div class="card-header"><h3>Category-Wise Spending</h3><span class="card-note">Total: ${R.formatPaise(grandTotalPaise)}</span></div>
                ${!categoryRows.length ? `<div class="empty-state"><p>No category spending in selected date range.</p></div>` : `
                <table class="data-table"><thead><tr><th>Category</th><th class="num">Items</th><th>Share</th><th class="num">Actual Spend</th></tr></thead>
                <tbody>${categoryRows.map((c) => {
                  const pct = grandTotalPaise > 0 ? Math.round((c.spendPaise / grandTotalPaise) * 100) : 0;
                  return `<tr><td><strong>${R.escapeHTML(c.category)}</strong></td><td class="num">${c.items}</td><td><div class="share-bar-wrap"><div class="share-bar-track"><div class="share-bar-fill" style="width:${pct}%"></div></div><span>${pct}%</span></div></td><td class="num"><strong>${R.formatPaise(c.spendPaise)}</strong></td></tr>`;
                }).join("")}</tbody></table>`}
              </section>

              <section class="table-card">
                <div class="card-header"><h3>Product Purchase Frequency</h3><span class="card-note">From completed trips</span></div>
                ${!freqRows.length ? `<div class="empty-state"><p>No product purchases in selected date range.</p></div>` : `
                <table class="data-table"><thead><tr><th>Product</th><th class="num">Times Bought</th><th class="num">Total Qty</th><th class="num">Total Spend</th><th>Last Bought</th></tr></thead>
                <tbody>${freqRows.map((f) => `<tr><td><strong>${R.escapeHTML(f.product)}</strong></td><td class="num">${f.count}</td><td class="num">${f.totalQty} ${R.escapeHTML(f.unit)}</td><td class="num"><strong>${R.formatPaise(f.spendPaise)}</strong></td><td>${R.formatDate(f.lastDate)}</td></tr>`).join("")}</tbody></table>`}
              </section>

              <section class="table-card">
                <div class="card-header"><h3>Historical Price Comparisons</h3><span class="card-note">Personal quotes vs estimates</span></div>
                ${!priceCompRows.length ? `<div class="empty-state"><p>No price records in selected date range.</p></div>` : `
                <table class="data-table"><thead><tr><th>Product</th><th class="num">Latest Quote</th><th class="num">Latest Estimate</th><th class="num">Min–Max Range</th><th class="num">Records</th></tr></thead>
                <tbody>${priceCompRows.map((pr) => {
                  const latestByDate = (records) => [...records].sort((a, b) =>
                    b.recordedDate.localeCompare(a.recordedDate)
                  )[0];
                  const lq = latestByDate(pr.quotes)?.pricePaise;
                  const le = latestByDate(pr.estimates)?.pricePaise;
                  return `<tr><td><strong>${R.escapeHTML(pr.product)}</strong></td><td class="num">${lq !== undefined ? R.formatPaise(lq) : "—"}</td><td class="num">${le !== undefined ? R.formatPaise(le) : "—"}</td><td class="num">${R.formatPaise(Math.min(...pr.all))} – ${R.formatPaise(Math.max(...pr.all))}</td><td class="num">${pr.all.length}</td></tr>`;
                }).join("")}</tbody></table>`}
              </section>
            </div>
          `;

          document.getElementById("repFrom").addEventListener("change", (e) => { st.dateFrom = e.target.value; this.render(); });
          document.getElementById("repTo").addEventListener("change", (e) => { st.dateTo = e.target.value; this.render(); });
          document.getElementById("repLast30Btn").addEventListener("click", () => {
            const today = P.todayISO();
            const from = new Date(`${today}T00:00:00`);
            from.setDate(from.getDate() - 29);
            st.dateFrom = [
              from.getFullYear(),
              String(from.getMonth() + 1).padStart(2, "0"),
              String(from.getDate()).padStart(2, "0")
            ].join("-");
            st.dateTo = today;
            this.render();
          });
          document.getElementById("repAllBtn").addEventListener("click", () => { st.dateFrom = ""; st.dateTo = ""; this.render(); });
          document.getElementById("exportCsvBtn").addEventListener("click", () => {
            const headers = [
              "Report Type",
              "Label",
              "Count / Trips",
              "Quantity",
              "Actual Spend (INR)",
              "Latest Quote (INR)",
              "Latest Estimate (INR)",
              "Environment"
            ];
            const rows = [
              ...monthlyRows.map((m) => ["Monthly Spending", m.month, m.trips, m.items, R.paiseToRupeesString(m.spendPaise), "", "", "Demo"]),
              ...categoryRows.map((c) => ["Category Spending", c.category, c.items, "", R.paiseToRupeesString(c.spendPaise), "", "", "Demo"]),
              ...freqRows.map((f) => ["Product Purchase Frequency", f.product, f.count, f.totalQty, R.paiseToRupeesString(f.spendPaise), "", "", "Demo"]),
              ...priceCompRows.map((pr) => {
                const latestByDate = (records) => [...records].sort((a, b) => b.recordedDate.localeCompare(a.recordedDate))[0];
                const latestQuote = latestByDate(pr.quotes)?.pricePaise;
                const latestEstimate = latestByDate(pr.estimates)?.pricePaise;
                return [
                  "Historical Price Comparison",
                  pr.product,
                  pr.all.length,
                  "",
                  "",
                  latestQuote !== undefined ? R.paiseToRupeesString(latestQuote) : "",
                  latestEstimate !== undefined ? R.paiseToRupeesString(latestEstimate) : "",
                  "Demo"
                ];
              })
            ];
            R.downloadCSV(`nammalist-report-${P.todayISO()}.csv`, R.buildCSV(headers, rows));
            UI.showToast("Exported CSV report from recorded demo data.");
          });
        }
      };

      /* =========================================================================
       * 13. NAVIGATION, GLOBAL SEARCH, UI STATES & APP BOOTSTRAP
       * ========================================================================= */
