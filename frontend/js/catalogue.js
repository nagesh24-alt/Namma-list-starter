window.NammaListCatalogue = {
        render() {
          const st = window.NammaListState.catalogue;
          if (st.detailId) { this.renderDetail(st.detailId); return; }

          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const products = P.listProducts();
          const categories = P.listCategories();
          const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));

          const q = st.search.trim().toLowerCase();
          let filtered = products.filter((p) => {
            const matchCat = st.categoryId === "All" || p.categoryId === st.categoryId;
            const matchStatus = st.status === "All" || p.status === st.status;
            const matchQ = !q || p.name.toLowerCase().includes(q) || (catMap[p.categoryId] || "").toLowerCase().includes(q);
            return matchCat && matchStatus && matchQ;
          });

          filtered = UI.sortRows(filtered, st.sortBy, st.sortDir, {
            name: (p) => p.name.toLowerCase(),
            category: (p) => (catMap[p.categoryId] || "").toLowerCase(),
            defaultUnit: (p) => p.defaultUnit,
            status: (p) => p.status,
            createdDate: (p) => p.createdDate
          });

          const pageInfo = UI.paginate(filtered, st);
          const main = document.getElementById("mainContent");
          main.innerHTML = `
            ${UI.demoBanner("Product Catalogue — manage personal products, default units, categories, and active/archived status.")}
            <section class="table-card">
              <div class="module-toolbar">
                <div class="toolbar-filters">
                  <input id="catSearch" class="filter-input" type="search" value="${R.escapeHTML(st.search)}" placeholder="Search products..." aria-label="Search products">
                  <select id="catCategoryFilter" class="filter-select" aria-label="Filter by category">
                    <option value="All">All Categories</option>
                    ${categories.map((c) => `<option value="${c.id}" ${st.categoryId === c.id ? "selected" : ""}>${R.escapeHTML(c.name)}</option>`).join("")}
                  </select>
                  <select id="catStatusFilter" class="filter-select" aria-label="Filter by status">
                    ${["Active", "Archived", "All"].map((s) => `<option value="${s}" ${st.status === s ? "selected" : ""}>Status: ${s}</option>`).join("")}
                  </select>
                </div>
                <div class="toolbar-actions">
                  <button type="button" class="button primary" id="addProductBtn">＋ Add Product</button>
                </div>
              </div>
              ${!pageInfo.items.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">◇</div><h4>No products found</h4><p>Adjust your filters or add a new product to the catalogue.</p><button type="button" class="button primary" id="emptyAddProdBtn">Add Product</button></div></div>` : `
              <table class="data-table">
                <thead>
                  <tr>
                    ${UI.sortHeader("Product Name", "name", st)}
                    ${UI.sortHeader("Category", "category", st)}
                    ${UI.sortHeader("Default Unit", "defaultUnit", st)}
                    ${UI.sortHeader("Status", "status", st)}
                    ${UI.sortHeader("Created Date", "createdDate", st)}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageInfo.items.map((p) => `
                    <tr>
                      <td><strong>${R.escapeHTML(p.name)}</strong></td>
                      <td>${R.escapeHTML(catMap[p.categoryId] || "Uncategorized")}</td>
                      <td>${R.escapeHTML(p.defaultUnit)}</td>
                      <td><span class="status-badge status-${p.status.toLowerCase()}">${p.status}</span></td>
                      <td>${R.formatDate(p.createdDate)}</td>
                      <td>
                        <div class="row-actions">
                          <button type="button" class="action-link" data-view-prod="${p.id}">Detail</button>
                          <button type="button" class="action-link" data-edit-prod="${p.id}">Edit</button>
                          <button type="button" class="action-link ${p.status === "Active" ? "danger" : ""}" data-toggle-prod="${p.id}">${p.status === "Active" ? "Archive" : "Restore"}</button>
                        </div>
                      </td>
                    </tr>`).join("")}
                </tbody>
              </table>`}
              ${UI.paginationMarkup(pageInfo, st)}
            </section>
          `;

          document.getElementById("catSearch").addEventListener("input", (e) => { st.search = e.target.value; st.page = 1; this.render(); });
          document.getElementById("catCategoryFilter").addEventListener("change", (e) => { st.categoryId = e.target.value; st.page = 1; this.render(); });
          document.getElementById("catStatusFilter").addEventListener("change", (e) => { st.status = e.target.value; st.page = 1; this.render(); });
          document.getElementById("addProductBtn").addEventListener("click", () => this.openProductDialog());
          document.getElementById("emptyAddProdBtn")?.addEventListener("click", () => this.openProductDialog());
          main.querySelectorAll("[data-view-prod]").forEach((b) => b.addEventListener("click", () => { st.detailId = b.dataset.viewProd; this.render(); }));
          main.querySelectorAll("[data-edit-prod]").forEach((b) => b.addEventListener("click", () => this.openProductDialog(b.dataset.editProd)));
          main.querySelectorAll("[data-toggle-prod]").forEach((b) => b.addEventListener("click", () => this.toggleArchive(b.dataset.toggleProd)));
          UI.bindTableControls(main, st, () => this.render());
        },

        renderDetail(productId) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const prod = P.listProducts().find((p) => p.id === productId);
          if (!prod) { window.NammaListState.catalogue.detailId = null; this.render(); return; }
          const cat = P.listCategories().find((c) => c.id === prod.categoryId);
          const prices = P.listPriceRecords().filter((r) => r.productId === prod.id || r.productName.toLowerCase() === prod.name.toLowerCase());
          const purchases = P.listPurchases().flatMap((pur) => pur.items.filter((i) => i.productId === prod.id).map((i) => ({ ...i, date: pur.purchaseDate, shopName: pur.shopName })));

          const main = document.getElementById("mainContent");
          main.innerHTML = `
            <div class="detail-header">
              <div class="detail-title-group">
                <button type="button" class="button secondary sm" id="backToCatBtn">← Back to Catalogue</button>
                <h2>${R.escapeHTML(prod.name)}</h2>
                <span class="status-badge status-${prod.status.toLowerCase()}">${prod.status}</span>
              </div>
              <div class="toolbar-actions">
                <button type="button" class="button secondary" id="editDetailProdBtn">Edit Product</button>
                <button type="button" class="button ${prod.status === "Active" ? "danger" : "primary"}" id="archiveDetailProdBtn">${prod.status === "Active" ? "Archive Product" : "Restore Product"}</button>
              </div>
            </div>
            <section class="table-card" style="margin-bottom:16px">
              <div class="meta-grid">
                <div class="meta-item"><span>Category</span><strong>${R.escapeHTML(cat?.name || "Uncategorized")}</strong></div>
                <div class="meta-item"><span>Default Unit</span><strong>${R.escapeHTML(prod.defaultUnit)}</strong></div>
                <div class="meta-item"><span>Created Date</span><strong>${R.formatDate(prod.createdDate)}</strong></div>
              </div>
            </section>
            <div class="reports-grid">
              <section class="table-card">
                <div class="card-header"><h3>Recorded Price Quotes & Estimates</h3><span class="card-note">${prices.length} record(s)</span></div>
                ${!prices.length ? `<div class="empty-state"><p>No price records logged for this product yet.</p></div>` : `
                <table class="data-table"><thead><tr><th>Date</th><th>Qty/Unit</th><th class="num">Price</th><th>Source</th><th>Shop</th></tr></thead>
                <tbody>${prices.map((r) => `<tr><td>${R.formatDate(r.recordedDate)}</td><td>${r.quantity} ${R.escapeHTML(r.unit)}</td><td class="num"><strong>${R.formatPaise(r.pricePaise)}</strong></td><td>${R.priceSourceLabel(r.source)}</td><td>${R.escapeHTML(r.shopName || "—")}</td></tr>`).join("")}</tbody></table>`}
              </section>
              <section class="table-card">
                <div class="card-header"><h3>Completed Purchase Occurrences</h3><span class="card-note">${purchases.length} purchase(s)</span></div>
                ${!purchases.length ? `<div class="empty-state"><p>No completed purchases for this product yet.</p></div>` : `
                <table class="data-table"><thead><tr><th>Date</th><th>Qty</th><th class="num">Actual Paid</th><th>Shop</th></tr></thead>
                <tbody>${purchases.map((p) => `<tr><td>${R.formatDate(p.date)}</td><td>${p.quantity} ${R.escapeHTML(p.unit)}</td><td class="num"><strong>${R.formatPaise(p.actualPaidPaise)}</strong></td><td>${R.escapeHTML(p.shopName || "—")}</td></tr>`).join("")}</tbody></table>`}
              </section>
            </div>
          `;
          document.getElementById("backToCatBtn").addEventListener("click", () => { window.NammaListState.catalogue.detailId = null; this.render(); });
          document.getElementById("editDetailProdBtn").addEventListener("click", () => this.openProductDialog(prod.id));
          document.getElementById("archiveDetailProdBtn").addEventListener("click", () => this.toggleArchive(prod.id));
        },

        openProductDialog(editId = null, onDone = null) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          const existing = editId ? P.listProducts().find((p) => p.id === editId) : null;
          const activeCats = P.listCategories().filter((c) => c.status === "Active" || c.id === existing?.categoryId);
          const units = P.getUnits();

          UI.openDialog({
            title: existing ? "Edit Product" : "Add Product",
            description: existing ? "Update product details in your catalogue." : "Add a new product to your personal catalogue.",
            icon: "◇",
            confirmText: existing ? "Save Changes" : "Add Product",
            fields: `
              <div class="form-field"><label for="prodNameInput">Product Name *</label><input id="prodNameInput" type="text" value="${R.escapeHTML(existing?.name || "")}" required placeholder="e.g. Ragi Flour"><span class="field-error" id="prodNameInputError"></span></div>
              <div class="form-row-2">
                <div class="form-field"><label for="prodCatInput">Category *</label><select id="prodCatInput">${activeCats.map((c) => `<option value="${c.id}" ${existing?.categoryId === c.id ? "selected" : ""}>${R.escapeHTML(c.name)}</option>`).join("")}</select><span class="field-error" id="prodCatInputError"></span></div>
                <div class="form-field"><label for="prodUnitInput">Default Unit *</label><select id="prodUnitInput">${units.map((u) => `<option value="${u}" ${existing?.defaultUnit === u ? "selected" : ""}>${u}</option>`).join("")}</select></div>
              </div>`,
            onConfirm: () => {
              V.clearErrors(document.getElementById("actionDialogFields"));
              const name = document.getElementById("prodNameInput").value.trim();
              const categoryId = document.getElementById("prodCatInput").value;
              const defaultUnit = document.getElementById("prodUnitInput").value;
              if (!name) { V.setError("prodNameInput", "Product name is required."); return; }
              if (R.isDuplicateProductName(name, P.listProducts(), editId)) {
                V.setError("prodNameInput", "A product with this name already exists in your catalogue.");
                return;
              }
              if (existing) {
                P.updateProduct(existing.id, { name, categoryId, defaultUnit });
                UI.showToast(`Updated "${name}".`);
              } else {
                P.createProduct({ name, categoryId, defaultUnit });
                UI.showToast(`Added "${name}" to catalogue.`);
              }
              UI.closeDialog();
              if (onDone) onDone(); else this.render();
            }
          });
        },

        toggleArchive(id) {
          const P = window.NammaListDataProvider;
          const UI = window.NammaListUI;
          const prod = P.listProducts().find((p) => p.id === id);
          if (!prod) return;
          const next = prod.status === "Active" ? "Archived" : "Active";
          UI.openDialog({
            title: `${next === "Archived" ? "Archive" : "Restore"} Product?`,
            description: next === "Archived" ? `Archive "${prod.name}"? It will be hidden from active list pickers but preserved in historical records.` : `Restore "${prod.name}" to Active status?`,
            icon: "◇",
            danger: next === "Archived",
            confirmText: next === "Archived" ? "Archive" : "Restore",
            onConfirm: () => {
              P.setProductStatus(id, next);
              UI.closeDialog();
              UI.showToast(`"${prod.name}" is now ${next}.`);
              this.render();
            }
          });
        }
      };

      /* =========================================================================
       * 9. MODULE 3: CATEGORIES
       * ========================================================================= */
