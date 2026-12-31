window.NammaListPriceHistory = {
        _prices: [],
        _products: [],
        async render() {
          const st = window.NammaListState.prices;
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          let records;
          let products;
          try {
            [this._prices, this._products] = await Promise.all([window.NammaListAPI.listPriceRecords(), window.NammaListAPI.listProducts()]);
            records = this._prices;
            products = this._products;
          } catch (err) {
            UI.showToast(err.message);
            const main = document.getElementById("mainContent");
            main.innerHTML = `<section class="table-card"><div class="error-state"><div class="error-state-inner"><h4>Price History unavailable</h4><p>${R.escapeHTML(err.message)}</p><button class="button primary" id="retryPrices">Retry</button></div></div></section>`;
            document.getElementById("retryPrices").addEventListener("click", () => this.render());
            return;
          }

          const q = st.search.trim().toLowerCase();
          let filtered = records.filter((r) => {
            const matchProd = st.productId === "All" || r.productId === st.productId || r.productName === st.productId;
            const matchSource = st.source === "All" || r.source === st.source;
            const matchFrom = !st.dateFrom || r.recordedDate >= st.dateFrom;
            const matchTo = !st.dateTo || r.recordedDate <= st.dateTo;
            const matchQ = !q || r.productName.toLowerCase().includes(q) || (r.shopName || "").toLowerCase().includes(q);
            return matchProd && matchSource && matchFrom && matchTo && matchQ;
          });

          filtered = UI.sortRows(filtered, st.sortBy, st.sortDir, {
            productName: (r) => r.productName.toLowerCase(),
            pricePaise: (r) => r.pricePaise,
            source: (r) => r.source,
            shopName: (r) => (r.shopName || "").toLowerCase(),
            recordedDate: (r) => r.recordedDate
          });

          // Historical price comparison summary for filtered set
          const compPrices = filtered.map((r) => r.pricePaise);
          const minP = compPrices.length ? Math.min(...compPrices) : null;
          const maxP = compPrices.length ? Math.max(...compPrices) : null;
          const avgP = compPrices.length ? Math.round(compPrices.reduce((a, b) => a + b, 0) / compPrices.length) : null;
          const latestQuoted = filtered.find((r) => r.source === "shopkeeper_quoted");
          const latestEst = filtered.find((r) => r.source === "customer_estimate");

          const pageInfo = UI.paginate(filtered, st);
          const main = document.getElementById("mainContent");
          main.innerHTML = `
            <div class="demo-banner" role="note"><span>Note: Price records are saved in MongoDB. Entries are personal quotes or estimates, not verified market prices.</span></div>
            <section class="table-card">
              <div class="module-toolbar">
                <div class="toolbar-filters">
                  <input id="priceSearch" class="filter-input" type="search" value="${R.escapeHTML(st.search)}" placeholder="Search product or shop..." aria-label="Search price records">
                  <select id="priceProdFilter" class="filter-select" aria-label="Filter by product">
                    <option value="All">All Products</option>
                    ${products.map((p) => `<option value="${p.id}" ${st.productId === p.id ? "selected" : ""}>${R.escapeHTML(p.name)}</option>`).join("")}
                  </select>
                  <select id="priceSourceFilter" class="filter-select" aria-label="Filter by price source">
                    <option value="All">All Sources</option>
                    ${R.ALLOWED_PRICE_SOURCES.map((s) => `<option value="${s.value}" ${st.source === s.value ? "selected" : ""}>${s.label}</option>`).join("")}
                  </select>
                  <input id="priceDateFrom" class="filter-input filter-date" type="date" value="${st.dateFrom}" aria-label="From date">
                  <input id="priceDateTo" class="filter-input filter-date" type="date" value="${st.dateTo}" aria-label="To date">
                </div>
                <div class="toolbar-actions">
                  <button type="button" class="button primary" id="addPriceBtn">＋ Add Price Record</button>
                </div>
              </div>

              <div class="comparison-grid" aria-label="Historical price comparison">
                <div class="comparison-stat"><span>Lowest Recorded</span><strong>${minP !== null ? R.formatPaise(minP) : "—"}</strong><small>${filtered.length} matching record(s)</small></div>
                <div class="comparison-stat"><span>Highest Recorded</span><strong>${maxP !== null ? R.formatPaise(maxP) : "—"}</strong><small>Across filtered entries</small></div>
                <div class="comparison-stat"><span>Average Recorded</span><strong>${avgP !== null ? R.formatPaise(avgP) : "—"}</strong><small>Not a market benchmark</small></div>
                <div class="comparison-stat"><span>Latest Quote vs Estimate</span><strong>${latestQuoted ? R.formatPaise(latestQuoted.pricePaise) : "—"} / ${latestEst ? R.formatPaise(latestEst.pricePaise) : "—"}</strong><small>Quoted / Estimate</small></div>
              </div>

              ${!pageInfo.items.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">◷</div><h4>No price records match</h4><p>Adjust filters or record a shopkeeper quote / personal estimate.</p><button type="button" class="button primary" id="emptyAddPriceBtn">Add Price Record</button></div></div>` : `
              <table class="data-table">
                <thead>
                  <tr>
                    ${UI.sortHeader("Product", "productName", st)}
                    <th>Qty / Unit</th>
                    ${UI.sortHeader("Recorded Price", "pricePaise", st, true)}
                    ${UI.sortHeader("Price Source", "source", st)}
                    ${UI.sortHeader("Shop Name", "shopName", st)}
                    ${UI.sortHeader("Recorded Date", "recordedDate", st)}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageInfo.items.map((r) => `
                    <tr>
                      <td><strong>${R.escapeHTML(r.productName)}</strong></td>
                      <td>${r.quantity} ${R.escapeHTML(r.unit)}</td>
                      <td class="num"><strong>${R.formatPaise(r.pricePaise)}</strong><br><small style="color:var(--muted)">${r.pricePaise} paise</small></td>
                      <td><span class="source-badge ${r.source === "shopkeeper_quoted" ? "source-shop" : "source-estimate"}"><span class="source-dot"></span>${R.priceSourceLabel(r.source)}</span></td>
                      <td>${r.shopName ? R.escapeHTML(r.shopName) : "—"}</td>
                      <td>${R.formatDate(r.recordedDate)}</td>
                      <td>
                        <div class="row-actions">
                          <button type="button" class="action-link" data-edit-price="${r.id}">Edit</button>
                          <button type="button" class="action-link danger" data-del-price="${r.id}">Delete</button>
                        </div>
                      </td>
                    </tr>`).join("")}
                </tbody>
              </table>`}
              ${UI.paginationMarkup(pageInfo, st)}
            </section>
          `;

          document.getElementById("priceSearch").addEventListener("input", (e) => { st.search = e.target.value; st.page = 1; this.render(); });
          document.getElementById("priceProdFilter").addEventListener("change", (e) => { st.productId = e.target.value; st.page = 1; this.render(); });
          document.getElementById("priceSourceFilter").addEventListener("change", (e) => { st.source = e.target.value; st.page = 1; this.render(); });
          document.getElementById("priceDateFrom").addEventListener("change", (e) => { st.dateFrom = e.target.value; st.page = 1; this.render(); });
          document.getElementById("priceDateTo").addEventListener("change", (e) => { st.dateTo = e.target.value; st.page = 1; this.render(); });
          document.getElementById("addPriceBtn").addEventListener("click", () => this.openPriceDialog());
          document.getElementById("emptyAddPriceBtn")?.addEventListener("click", () => this.openPriceDialog());
          main.querySelectorAll("[data-edit-price]").forEach((b) => b.addEventListener("click", () => this.openPriceDialog(b.dataset.editPrice)));
          main.querySelectorAll("[data-del-price]").forEach((b) => b.addEventListener("click", () => this.openDeleteDialog(b.dataset.delPrice)));
          UI.bindTableControls(main, st, () => this.render());
        },

        openPriceDialog(editId = null, onDone = null) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          const existing = editId ? this._prices.find((r) => r.id === editId) : null;
          const products = this._products.filter((p) => p.status === "Active" || p.id === existing?.productId);
          const units = P.getUnits();

          UI.openDialog({
            title: existing ? "Edit Price Record" : "Add Price Record",
            description: "Save a personal shopkeeper quote or customer estimate (stored as integer paise). Never treated as a verified market price.",
            icon: "◷",
            confirmText: existing ? "Save Changes" : "Save Price Record",
            fields: `
              <div class="form-field"><label for="prProd">Product *</label><select id="prProd">${products.map((p) => `<option value="${p.id}" data-unit="${p.defaultUnit}" ${existing?.productId === p.id ? "selected" : ""}>${R.escapeHTML(p.name)}</option>`).join("")}</select></div>
              <div class="form-row-2">
                <div class="form-field"><label for="prQty">Quantity *</label><input id="prQty" type="number" min="0.1" step="0.1" value="${existing?.quantity ?? 1}" required><span class="field-error" id="prQtyError"></span></div>
                <div class="form-field"><label for="prUnit">Unit *</label><select id="prUnit">${units.map((u) => `<option value="${u}" ${(existing?.unit || products[0]?.defaultUnit) === u ? "selected" : ""}>${u}</option>`).join("")}</select></div>
              </div>
              <div class="form-row-2">
                <div class="form-field"><label for="prRupees">Price (INR ₹) *</label><input id="prRupees" type="number" min="0" step="0.01" value="${existing ? R.paiseToRupeesString(existing.pricePaise) : ""}" required placeholder="e.g. 168.00"><span class="form-hint">Stored as integer paise</span><span class="field-error" id="prRupeesError"></span></div>
                <div class="form-field"><label for="prSource">Price Source *</label><select id="prSource">${R.ALLOWED_PRICE_SOURCES.map((s) => `<option value="${s.value}" ${existing?.source === s.value ? "selected" : ""}>${s.label}</option>`).join("")}</select></div>
              </div>
              <div class="form-row-2">
                <div class="form-field"><label for="prShop">Shop Name (optional)</label><input id="prShop" type="text" value="${R.escapeHTML(existing?.shopName || "")}" placeholder="Optional"></div>
                <div class="form-field"><label for="prDate">Recorded Date *</label><input id="prDate" type="date" value="${existing?.recordedDate || P.todayISO()}" required></div>
              </div>`,
            onConfirm: async () => {
              V.clearErrors(document.getElementById("actionDialogFields"));
              const prodId = document.getElementById("prProd").value;
              const prod = products.find((p) => p.id === prodId);
              const qty = Number(document.getElementById("prQty").value);
              const pricePaise = R.rupeesToPaise(document.getElementById("prRupees").value);
              const source = document.getElementById("prSource").value;
              if (!Number.isFinite(qty) || qty <= 0) { V.setError("prQty", "Enter quantity > 0."); return; }
              if (pricePaise === null || document.getElementById("prRupees").value === "") { V.setError("prRupees", "Enter a valid non-negative price."); return; }
              const payload = {
                productId: prod.id,
                productName: prod.name,
                quantity: qty,
                unit: document.getElementById("prUnit").value,
                pricePaise,
                source,
                shopName: document.getElementById("prShop").value,
                recordedDate: document.getElementById("prDate").value || P.todayISO()
              };
              try {
                if (existing) { await window.NammaListAPI.updatePriceRecord(existing.id, payload); UI.showToast("Price record updated."); }
                else { await window.NammaListAPI.createPriceRecord(payload); UI.showToast("Price record saved."); }
              } catch (err) { UI.showToast(err.message); return; }
              UI.closeDialog();
              if (onDone) onDone(); else this.render();
            }
          });
        },

        openDeleteDialog(id) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const rec = this._prices.find((r) => r.id === id);
          if (!rec) return;
          UI.openDialog({
            title: "Delete Price Record?",
            description: `Delete recorded price for ${rec.productName} (${R.formatPaise(rec.pricePaise)}) on ${R.formatDate(rec.recordedDate)}?`,
            icon: "♲",
            danger: true,
            confirmText: "Delete Record",
            onConfirm: async () => {
              try { await window.NammaListAPI.deletePriceRecord(id); } catch (err) { UI.showToast(err.message); return; }
              UI.closeDialog();
              UI.showToast("Price record deleted.");
              this.render();
            }
          });
        }
      };

      /* =========================================================================
       * 11. MODULE 5: PURCHASE HISTORY
       * ========================================================================= */
