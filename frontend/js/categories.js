window.NammaListCategories = {
        _categories: [],
        _products: [],
        async render() {
          const st = window.NammaListState.categories;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          let categories;
          let products;
          try {
            [this._categories, this._products] = await Promise.all([window.NammaListAPI.listCategories(), window.NammaListAPI.listProducts()]);
            categories = this._categories;
            products = this._products;
          } catch (err) {
            UI.showToast(err.message);
            const main = document.getElementById("mainContent");
            main.innerHTML = `<section class="table-card"><div class="error-state"><div class="error-state-inner"><h4>Categories unavailable</h4><p>${R.escapeHTML(err.message)}</p><button class="button primary" id="retryCategories">Retry</button></div></div></section>`;
            document.getElementById("retryCategories").addEventListener("click", () => this.render());
            return;
          }
          const countFor = (catId) => products.filter((p) => p.categoryId === catId).length;

          const q = st.search.trim().toLowerCase();
          let filtered = categories.filter((c) => {
            const matchStatus = st.status === "All" || c.status === st.status;
            const matchQ = !q || c.name.toLowerCase().includes(q);
            return matchStatus && matchQ;
          });

          filtered = UI.sortRows(filtered, st.sortBy, st.sortDir, {
            name: (c) => c.name.toLowerCase(),
            productCount: (c) => countFor(c.id),
            status: (c) => c.status,
            createdDate: (c) => c.createdDate
          });

          const pageInfo = UI.paginate(filtered, st);
          const main = document.getElementById("mainContent");
          main.innerHTML = `
            ${UI.demoBanner("Categories and product assignments are saved in MongoDB.")}
            <section class="table-card">
              <div class="module-toolbar">
                <div class="toolbar-filters">
                  <input id="catsSearch" class="filter-input" type="search" value="${R.escapeHTML(st.search)}" placeholder="Search categories..." aria-label="Search categories">
                  <select id="catsStatusFilter" class="filter-select" aria-label="Filter by status">
                    ${["All", "Active", "Archived"].map((s) => `<option value="${s}" ${st.status === s ? "selected" : ""}>Status: ${s}</option>`).join("")}
                  </select>
                </div>
                <div class="toolbar-actions">
                  <button type="button" class="button primary" id="newCatBtn">＋ New Category</button>
                </div>
              </div>
              ${!pageInfo.items.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">⌑</div><h4>No categories found</h4><p>Create a category to group your products.</p><button type="button" class="button primary" id="emptyNewCatBtn">Create Category</button></div></div>` : `
              <table class="data-table">
                <thead>
                  <tr>
                    ${UI.sortHeader("Category Name", "name", st)}
                    ${UI.sortHeader("Products", "productCount", st, true)}
                    ${UI.sortHeader("Status", "status", st)}
                    ${UI.sortHeader("Created Date", "createdDate", st)}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageInfo.items.map((c) => {
                    const cnt = countFor(c.id);
                    return `
                    <tr>
                      <td><strong>${R.escapeHTML(c.name)}</strong></td>
                      <td class="num">${cnt}</td>
                      <td><span class="status-badge status-${c.status.toLowerCase()}">${c.status}</span></td>
                      <td>${R.formatDate(c.createdDate)}</td>
                      <td>
                        <div class="row-actions">
                          <button type="button" class="action-link" data-rename-cat="${c.id}">Rename</button>
                          <button type="button" class="action-link" data-archive-cat="${c.id}">${c.status === "Active" ? "Archive" : "Restore"}</button>
                          <button type="button" class="action-link danger" data-delete-cat="${c.id}">Delete</button>
                        </div>
                      </td>
                    </tr>`;
                  }).join("")}
                </tbody>
              </table>`}
              ${UI.paginationMarkup(pageInfo, st)}
            </section>
          `;

          document.getElementById("catsSearch").addEventListener("input", (e) => { st.search = e.target.value; st.page = 1; this.render(); });
          document.getElementById("catsStatusFilter").addEventListener("change", (e) => { st.status = e.target.value; st.page = 1; this.render(); });
          document.getElementById("newCatBtn").addEventListener("click", () => this.openCategoryDialog());
          document.getElementById("emptyNewCatBtn")?.addEventListener("click", () => this.openCategoryDialog());
          main.querySelectorAll("[data-rename-cat]").forEach((b) => b.addEventListener("click", () => this.openCategoryDialog(b.dataset.renameCat)));
          main.querySelectorAll("[data-archive-cat]").forEach((b) => b.addEventListener("click", () => {
            const cat = this._categories.find((c) => c.id === b.dataset.archiveCat);
            if (!cat) return;
            const next = cat.status === "Active" ? "Archived" : "Active";
            window.NammaListAPI.updateCategory(cat.id, { status: next }).then(async () => { UI.showToast(`Category "${cat.name}" set to ${next}.`); await this.render(); }).catch((err) => UI.showToast(err.message));
          }));
          main.querySelectorAll("[data-delete-cat]").forEach((b) => b.addEventListener("click", () => this.openDeleteDialog(b.dataset.deleteCat)));
          UI.bindTableControls(main, st, () => this.render());
        },

        openCategoryDialog(editId = null) {
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          const existing = editId ? this._categories.find((c) => c.id === editId) : null;
          UI.openDialog({
            title: existing ? "Rename Category" : "Create Category",
            description: existing ? "Rename this product category." : "Add a new category for your products.",
            icon: "⌑",
            confirmText: existing ? "Save Name" : "Create Category",
            fields: `<div class="form-field"><label for="catNameInput">Category Name *</label><input id="catNameInput" type="text" value="${R.escapeHTML(existing?.name || "")}" required placeholder="e.g. Snacks & Dry Fruits"><span class="field-error" id="catNameInputError"></span></div>`,
            onConfirm: async () => {
              V.clearErrors(document.getElementById("actionDialogFields"));
              const name = document.getElementById("catNameInput").value.trim();
              if (!name) { V.setError("catNameInput", "Category name is required."); return; }
              if (R.isDuplicateCategoryName(name, this._categories, editId)) {
                V.setError("catNameInput", "A category with this name already exists.");
                return;
              }
              try {
                if (existing) { await window.NammaListAPI.updateCategory(existing.id, { name }); UI.showToast(`Renamed category to "${name}".`); }
                else { await window.NammaListAPI.createCategory(name); UI.showToast(`Created category "${name}".`); }
              } catch (err) { UI.showToast(err.message); return; }
              UI.closeDialog();
              await this.render();
            }
          });
        },

        openDeleteDialog(id) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          const cat = this._categories.find((c) => c.id === id);
          if (!cat) return;
          const linkedCount = this._products.filter((p) => p.categoryId === id).length;
          const otherCats = this._categories.filter((c) => c.id !== id && c.status === "Active");

          if (linkedCount > 0 && !otherCats.length) {
            UI.showToast("Create another active category before deleting the last category with products.");
            return;
          }

          UI.openDialog({
            title: "Delete Category?",
            description: linkedCount > 0
              ? `"${cat.name}" currently contains ${linkedCount} product(s). Select a category to reassign them to before deleting.`
              : `Delete empty category "${cat.name}"?`,
            icon: "♲",
            danger: true,
            confirmText: linkedCount > 0 ? "Reassign & Delete" : "Delete Category",
            fields: linkedCount > 0 ? `
              <div class="form-field">
                <label for="reassignCatSelect">Reassign ${linkedCount} product(s) to *</label>
                <select id="reassignCatSelect" required>
                  <option value="">-- Select target category --</option>
                  ${otherCats.map((c) => `<option value="${c.id}">${R.escapeHTML(c.name)}</option>`).join("")}
                </select>
                <span class="field-error" id="reassignCatSelectError"></span>
              </div>` : "",
            onConfirm: async () => {
              if (linkedCount > 0) {
                V.clearErrors(document.getElementById("actionDialogFields"));
                const targetId = document.getElementById("reassignCatSelect").value;
                if (!targetId) { V.setError("reassignCatSelect", "Please choose a category for product reassignment."); return; }
                try { await window.NammaListAPI.deleteCategory(id, targetId); } catch (err) { UI.showToast(err.message); return; }
                UI.showToast(`Reassigned ${linkedCount} product(s) and deleted "${cat.name}".`);
              } else {
                try { await window.NammaListAPI.deleteCategory(id); } catch (err) { UI.showToast(err.message); return; }
                UI.showToast(`Deleted "${cat.name}".`);
              }
              UI.closeDialog();
              await this.render();
            }
          });
        }
      };

      /* =========================================================================
       * 10. MODULE 4: PRICE HISTORY
       * ========================================================================= */
