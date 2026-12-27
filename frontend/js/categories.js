window.NammaListCategories = {
        render() {
          const st = window.NammaListState.categories;
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const categories = P.listCategories();
          const products = P.listProducts();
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
            ${UI.demoBanner("Categories — organize products and safely reassign products before deleting non-empty categories.")}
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
            const cat = P.listCategories().find((c) => c.id === b.dataset.archiveCat);
            if (!cat) return;
            const next = cat.status === "Active" ? "Archived" : "Active";
            P.setCategoryStatus(cat.id, next);
            UI.showToast(`Category "${cat.name}" set to ${next}.`);
            this.render();
          }));
          main.querySelectorAll("[data-delete-cat]").forEach((b) => b.addEventListener("click", () => this.openDeleteDialog(b.dataset.deleteCat)));
          UI.bindTableControls(main, st, () => this.render());
        },

        openCategoryDialog(editId = null) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          const existing = editId ? P.listCategories().find((c) => c.id === editId) : null;
          UI.openDialog({
            title: existing ? "Rename Category" : "Create Category",
            description: existing ? "Rename this product category." : "Add a new category for your products.",
            icon: "⌑",
            confirmText: existing ? "Save Name" : "Create Category",
            fields: `<div class="form-field"><label for="catNameInput">Category Name *</label><input id="catNameInput" type="text" value="${R.escapeHTML(existing?.name || "")}" required placeholder="e.g. Snacks & Dry Fruits"><span class="field-error" id="catNameInputError"></span></div>`,
            onConfirm: () => {
              V.clearErrors(document.getElementById("actionDialogFields"));
              const name = document.getElementById("catNameInput").value.trim();
              if (!name) { V.setError("catNameInput", "Category name is required."); return; }
              if (R.isDuplicateCategoryName(name, P.listCategories(), editId)) {
                V.setError("catNameInput", "A category with this name already exists.");
                return;
              }
              if (existing) { P.renameCategory(existing.id, name); UI.showToast(`Renamed category to "${name}".`); }
              else { P.createCategory(name); UI.showToast(`Created category "${name}".`); }
              UI.closeDialog();
              this.render();
            }
          });
        },

        openDeleteDialog(id) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          const cat = P.listCategories().find((c) => c.id === id);
          if (!cat) return;
          const linkedCount = P.listProducts().filter((p) => p.categoryId === id).length;
          const otherCats = P.listCategories().filter((c) => c.id !== id && c.status === "Active");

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
            onConfirm: () => {
              if (linkedCount > 0) {
                V.clearErrors(document.getElementById("actionDialogFields"));
                const targetId = document.getElementById("reassignCatSelect").value;
                if (!targetId) { V.setError("reassignCatSelect", "Please choose a category for product reassignment."); return; }
                P.deleteCategory(id, targetId);
                UI.showToast(`Reassigned ${linkedCount} product(s) and deleted "${cat.name}".`);
              } else {
                P.deleteCategory(id, null);
                UI.showToast(`Deleted "${cat.name}".`);
              }
              UI.closeDialog();
              this.render();
            }
          });
        }
      };

      /* =========================================================================
       * 10. MODULE 4: PRICE HISTORY
       * ========================================================================= */
