window.NammaListPurchaseHistory = {
        render() {
          const st = window.NammaListState.purchases;
          if (st.detailId) { this.renderDetail(st.detailId); return; }

          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const purchases = P.listPurchases();

          const q = st.search.trim().toLowerCase();
          let filtered = purchases.filter((p) => {
            const matchFrom = !st.dateFrom || p.purchaseDate >= st.dateFrom;
            const matchTo = !st.dateTo || p.purchaseDate <= st.dateTo;
            const matchQ = !q || p.tripName.toLowerCase().includes(q) || (p.shopName || "").toLowerCase().includes(q)
              || p.items.some((i) => i.productName.toLowerCase().includes(q));
            return matchFrom && matchTo && matchQ;
          });

          filtered = UI.sortRows(filtered, st.sortBy, st.sortDir, {
            purchaseDate: (p) => p.purchaseDate,
            tripName: (p) => p.tripName.toLowerCase(),
            items: (p) => p.items.length,
            total: (p) => R.calcPurchaseTotalPaise(p)
          });

          const pageInfo = UI.paginate(filtered, st);
          const main = document.getElementById("mainContent");
          main.innerHTML = `
            ${UI.demoBanner("Purchase History — shows only completed purchase snapshots. Incomplete or estimated lists are never included.")}
            <section class="table-card">
              <div class="module-toolbar">
                <div class="toolbar-filters">
                  <input id="purSearch" class="filter-input" type="search" value="${R.escapeHTML(st.search)}" placeholder="Search by product, trip, or shop..." aria-label="Search purchase history">
                  <input id="purFrom" class="filter-input filter-date" type="date" value="${st.dateFrom}" aria-label="From date">
                  <input id="purTo" class="filter-input filter-date" type="date" value="${st.dateTo}" aria-label="To date">
                </div>
              </div>
              ${!pageInfo.items.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">▤</div><h4>No completed purchases found</h4><p>Complete a shopping list with purchased items to record a purchase here.</p></div></div>` : `
              <table class="data-table">
                <thead>
                  <tr>
                    ${UI.sortHeader("Purchase Date", "purchaseDate", st)}
                    ${UI.sortHeader("Trip / List Name", "tripName", st)}
                    <th>Shop</th>
                    ${UI.sortHeader("Items Bought", "items", st, true)}
                    ${UI.sortHeader("Actual Spending", "total", st, true)}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageInfo.items.map((p) => `
                    <tr>
                      <td>${R.formatDate(p.purchaseDate)}</td>
                      <td><strong>${R.escapeHTML(p.tripName)}</strong></td>
                      <td>${p.shopName ? R.escapeHTML(p.shopName) : "—"}</td>
                      <td class="num">${p.items.length}</td>
                      <td class="num"><strong>${R.formatPaise(R.calcPurchaseTotalPaise(p))}</strong></td>
                      <td>
                        <div class="row-actions">
                          <button type="button" class="action-link" data-view-pur="${p.id}">Detail</button>
                          <button type="button" class="action-link" data-reuse-pur="${p.id}">Reuse as List</button>
                        </div>
                      </td>
                    </tr>`).join("")}
                </tbody>
              </table>`}
              ${UI.paginationMarkup(pageInfo, st)}
            </section>
          `;

          document.getElementById("purSearch").addEventListener("input", (e) => { st.search = e.target.value; st.page = 1; this.render(); });
          document.getElementById("purFrom").addEventListener("change", (e) => { st.dateFrom = e.target.value; st.page = 1; this.render(); });
          document.getElementById("purTo").addEventListener("change", (e) => { st.dateTo = e.target.value; st.page = 1; this.render(); });
          main.querySelectorAll("[data-view-pur]").forEach((b) => b.addEventListener("click", () => { st.detailId = b.dataset.viewPur; this.render(); }));
          main.querySelectorAll("[data-reuse-pur]").forEach((b) => b.addEventListener("click", () => this.reuseList(b.dataset.reusePur)));
          UI.bindTableControls(main, st, () => this.render());
        },

        renderDetail(purchaseId) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const pur = P.listPurchases().find((p) => p.id === purchaseId);
          if (!pur) { window.NammaListState.purchases.detailId = null; this.render(); return; }
          const total = R.calcPurchaseTotalPaise(pur);

          const main = document.getElementById("mainContent");
          main.innerHTML = `
            <div class="detail-header">
              <div class="detail-title-group">
                <button type="button" class="button secondary sm" id="backToPurBtn">← Back to Purchase History</button>
                <h2>${R.escapeHTML(pur.tripName)}</h2>
                <span class="status-badge status-completed">Completed Purchase</span>
              </div>
              <button type="button" class="button primary" id="detailReuseBtn">Reuse as New Shopping List</button>
            </div>
            <section class="table-card" style="margin-bottom:16px">
              <div class="meta-grid">
                <div class="meta-item"><span>Purchase Date</span><strong>${R.formatDate(pur.purchaseDate)}</strong></div>
                <div class="meta-item"><span>Shop</span><strong>${R.escapeHTML(pur.shopName || "Not specified")}</strong></div>
                <div class="meta-item"><span>Total Actual Spending</span><strong>${R.formatPaise(total)}</strong></div>
              </div>
              <table class="data-table">
                <thead><tr><th>Product (Snapshot)</th><th>Category (Snapshot)</th><th class="num">Purchased Qty</th><th>Unit</th><th class="num">Actual Paid</th></tr></thead>
                <tbody>
                  ${pur.items.map((it) => `
                    <tr>
                      <td><strong>${R.escapeHTML(it.productName)}</strong></td>
                      <td>${R.escapeHTML(it.categoryName)}</td>
                      <td class="num">${it.quantity}</td>
                      <td>${R.escapeHTML(it.unit)}</td>
                      <td class="num"><strong>${R.formatPaise(it.actualPaidPaise)}</strong></td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </section>
          `;
          document.getElementById("backToPurBtn").addEventListener("click", () => { window.NammaListState.purchases.detailId = null; this.render(); });
          document.getElementById("detailReuseBtn").addEventListener("click", () => this.reuseList(pur.id));
        },

        reuseList(purchaseId) {
          const newList = window.NammaListDataProvider.reusePurchaseAsList(purchaseId);
          if (!newList) return;
          window.NammaListUI.showToast(`Created draft list "${newList.name}" from previous purchase.`);
          window.NammaListState.lists.detailId = newList.id;
          window.NammaListNavigation.navigate("Shopping Lists");
        }
      };

      /* =========================================================================
       * 12. MODULE 6: REPORTS
       * ========================================================================= */
