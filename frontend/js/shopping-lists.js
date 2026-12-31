window.NammaListShoppingLists = {
        async render() {
          const st = window.NammaListState.lists;
          const UI = window.NammaListUI;
          const main = document.getElementById("mainContent");
          if (st.detailId) {
            await this.renderDetail(st.detailId);
            return;
          }
          const R = window.NammaListRules;
          let allLists;
          try {
            allLists = await window.NammaListAPI.listShoppingLists();
          } catch (error) {
            UI.showToast(`Unable to load shopping lists: ${error.message}`);
            main.innerHTML = `
              <section class="table-card">
                <div class="error-state"><div class="error-state-inner">
                  <div class="error-icon">!</div>
                  <h4>Shopping lists unavailable</h4>
                  <p>${R.escapeHTML(error.message)}</p>
                  <button class="button primary" type="button" id="retryShoppingLists">Retry</button>
                </div></div>
              </section>`;
            document.getElementById("retryShoppingLists").addEventListener("click", () => this.render());
            return;
          }
          this._lists = allLists;

          const q = st.search.trim().toLowerCase();
          let filtered = allLists.filter((l) => {
            const matchStatus = st.status === "All" || l.status === st.status;
            const matchQ = !q || l.name.toLowerCase().includes(q) || (l.notes || "").toLowerCase().includes(q);
            return matchStatus && matchQ;
          });

          filtered = UI.sortRows(filtered, st.sortBy, st.sortDir, {
            name: (l) => l.name.toLowerCase(),
            items: (l) => l.items.length,
            estimated: (l) => R.calcEstimatedTotalPaise(l),
            actual: (l) => R.calcActualTotalPaise(l),
            createdDate: (l) => l.createdDate,
            status: (l) => l.status
          });

          const pageInfo = UI.paginate(filtered, st);
          main.innerHTML = `
            <div class="demo-banner" role="note"><span><strong>Shopping Lists:</strong> Lists are saved to MongoDB.</span><span>Connected to the API</span></div>
            <section class="table-card">
              <div class="module-toolbar">
                <div class="toolbar-filters">
                  <input id="listsSearch" class="filter-input" type="search" value="${R.escapeHTML(st.search)}" placeholder="Search shopping lists..." aria-label="Search shopping lists">
                  <select id="listsStatusFilter" class="filter-select" aria-label="Filter by status">
                    ${["All", "Draft", "Active", "Completed"].map((s) => `<option value="${s}" ${st.status === s ? "selected" : ""}>Status: ${s}</option>`).join("")}
                  </select>
                </div>
                <div class="toolbar-actions">
                  <button type="button" class="button primary" id="newListBtn">＋ New Shopping List</button>
                </div>
              </div>
              ${!pageInfo.items.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">☷</div><h4>No matching shopping lists</h4><p>Try clearing filters or create a new shopping list.</p><button type="button" class="button primary" id="emptyNewListBtn">Create Shopping List</button></div></div>` : `
              <table class="data-table">
                <thead>
                  <tr>
                    ${UI.sortHeader("List Name", "name", st)}
                    ${UI.sortHeader("Items", "items", st, true)}
                    ${UI.sortHeader("Estimated Total", "estimated", st, true)}
                    ${UI.sortHeader("Actual Purchased", "actual", st, true)}
                    ${UI.sortHeader("Created", "createdDate", st)}
                    ${UI.sortHeader("Status", "status", st)}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageInfo.items.map((l) => `
                    <tr>
                      <td><strong>${R.escapeHTML(l.name)}</strong>${l.notes ? `<br><small style="color:var(--muted)">${R.escapeHTML(l.notes)}</small>` : ""}</td>
                      <td class="num">${l.items.length}</td>
                      <td class="num">${R.formatPaise(R.calcEstimatedTotalPaise(l))}</td>
                      <td class="num"><strong>${R.formatPaise(R.calcActualTotalPaise(l))}</strong></td>
                      <td>${R.formatDate(l.createdDate)}</td>
                      <td><span class="status-badge status-${l.status.toLowerCase()}">${l.status}</span></td>
                      <td>
                        <div class="row-actions">
                          <button type="button" class="action-link" data-open-list="${l.id}">Open</button>
                          <button type="button" class="action-link" data-edit-list="${l.id}">Edit</button>
                          <button type="button" class="action-link" data-dup-list="${l.id}">Reuse</button>
                          <button type="button" class="action-link danger" data-del-list="${l.id}">Delete</button>
                        </div>
                      </td>
                    </tr>`).join("")}
                </tbody>
              </table>`}
              ${UI.paginationMarkup(pageInfo, st)}
            </section>
          `;

          document.getElementById("listsSearch").addEventListener("input", (e) => { st.search = e.target.value; st.page = 1; this.render(); });
          document.getElementById("listsStatusFilter").addEventListener("change", (e) => { st.status = e.target.value; st.page = 1; this.render(); });
          document.getElementById("newListBtn").addEventListener("click", () => this.openCreateDialog());
          document.getElementById("emptyNewListBtn")?.addEventListener("click", () => this.openCreateDialog());
          main.querySelectorAll("[data-open-list]").forEach((b) => b.addEventListener("click", () => { st.detailId = b.dataset.openList; this.render(); }));
          main.querySelectorAll("[data-edit-list]").forEach((b) => b.addEventListener("click", () => this.openEditDialog(b.dataset.editList)));
          main.querySelectorAll("[data-dup-list]").forEach((b) => b.addEventListener("click", () => {
            this.duplicateList(b.dataset.dupList);
          }));
          main.querySelectorAll("[data-del-list]").forEach((b) => b.addEventListener("click", () => this.openDeleteDialog(b.dataset.delList)));
          UI.bindTableControls(main, st, () => this.render());
        },

        async duplicateList(listId, openCopy = false) {
          const UI = window.NammaListUI;
          let copy;
          try {
            const source = await window.NammaListAPI.getShoppingList(listId);
            copy = await window.NammaListAPI.createShoppingList({
              name: `${source.name} (Copy)`,
              notes: source.notes || ""
            });
            for (const item of source.items) {
              copy = await window.NammaListAPI.addListItem(copy.id, {
                productId: item.productId || null,
                productName: item.productName,
                categoryId: item.categoryId || null,
                quantity: item.quantity,
                unit: item.unit,
                estimatedUnitPaise: item.estimatedUnitPaise || 0
              });
            }
            UI.showToast(`Created "${copy.name}" for reuse.`);
            if (openCopy) {
              window.NammaListState.lists.detailId = copy.id;
              await this.renderDetail(copy.id);
            } else {
              await this.render();
            }
          } catch (error) {
            if (copy?.id) {
              try { await window.NammaListAPI.deleteShoppingList(copy.id); } catch { /* Keep the original API error visible. */ }
            }
            UI.showToast(`Unable to reuse list: ${error.message}`);
          }
        },

        async renderDetail(listId) {
          const P = window.NammaListDataProvider;
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          let list;
          try {
            list = await window.NammaListAPI.getShoppingList(listId);
          } catch (error) {
            UI.showToast(`Unable to load shopping list: ${error.message}`);
            window.NammaListState.lists.detailId = null;
            await this.render();
            return;
          }

          const units = P.getUnits();
          const estTotal = R.calcEstimatedTotalPaise(list);
          const actTotal = R.calcActualTotalPaise(list);
          const purchasedItems = list.items.filter((i) => i.purchased);
          const purchasedCount = purchasedItems.length;
          const purchaseReady = purchasedItems.some((item) => item.actualPaidPaise > 0) && list.status !== "Completed";
          const itemEditingDisabled = "";

          const main = document.getElementById("mainContent");
          main.innerHTML = `
            <div class="detail-header">
              <div class="detail-title-group">
                <button type="button" class="button secondary sm" id="backToListsBtn">← Back to Lists</button>
                <h2>${R.escapeHTML(list.name)}</h2>
                <span class="status-badge status-${list.status.toLowerCase()}">${list.status}</span>
              </div>
              <div class="toolbar-actions">
                <select id="detailStatusSelect" class="filter-select" aria-label="Change list status">
                  ${["Draft", "Active", "Completed"].map((s) => `<option value="${s}" ${list.status === s ? "selected" : ""}>Status: ${s}</option>`).join("")}
                </select>
                <button type="button" class="button secondary" id="detailEditBtn">Edit List</button>
                <button type="button" class="button secondary" id="detailDupBtn">Reuse List</button>
                <button type="button" class="button primary" id="recordPurchaseBtn" ${purchaseReady ? "" : 'disabled title="Mark an item as purchased and enter its actual paid amount first."'}>Record Completed Purchase</button>
              </div>
            </div>
            <p class="card-note">List details, items, and completed purchase snapshots are saved to MongoDB.</p>

            <section class="summary-grid" aria-label="List totals">
              <article class="summary-card"><div class="summary-icon">☷</div><div class="summary-copy"><span>Total Items</span><strong>${list.items.length}</strong><small>${purchasedCount} marked purchased</small></div></article>
              <article class="summary-card"><div class="summary-icon">≈</div><div class="summary-copy"><span>Estimated Total</span><strong>${R.formatPaise(estTotal)}</strong><small>Planned budget only</small></div></article>
              <article class="summary-card highlight"><div class="summary-icon">₹</div><div class="summary-copy"><span>Actual Purchase Total</span><strong>${R.formatPaise(actTotal)}</strong><small>Purchased items only</small></div></article>
              <article class="summary-card"><div class="summary-icon">◷</div><div class="summary-copy"><span>Created Date</span><strong style="font-size:18px">${R.formatDate(list.createdDate)}</strong><small>${R.escapeHTML(list.notes || "No notes")}</small></div></article>
            </section>

            <section class="table-card">
              <form class="inline-add-bar" id="addItemForm" novalidate>
                <div class="inline-add-title">Add expected product</div>
                <div class="inline-field expected-product-field">
                  <label for="addItemProduct">Product name *</label>
                  <input id="addItemProduct" type="text" required placeholder="Enter customer's expected product" ${itemEditingDisabled}>
                </div>
                <div class="inline-field" style="width:90px">
                  <label for="addItemQty">Qty</label>
                  <input id="addItemQty" type="number" min="0.1" step="0.1" value="1" required ${itemEditingDisabled}>
                </div>
                <div class="inline-field" style="width:95px">
                  <label for="addItemUnit">Unit</label>
                  <select id="addItemUnit" ${itemEditingDisabled}>${units.map((u) => `<option value="${u}">${u}</option>`).join("")}</select>
                </div>
                <div class="inline-field" style="width:130px">
                  <label for="addItemEst">Est. Unit Price (₹)</label>
                  <input id="addItemEst" type="number" min="0" step="0.01" value="0" placeholder="0.00" ${itemEditingDisabled}>
                </div>
                <button type="submit" class="button primary" ${itemEditingDisabled}>＋ Add Expected Product</button>
              </form>

              ${!list.items.length ? `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">◇</div><h4>No items in this list</h4><p>Select a product above to add it to this shopping list.</p></div></div>` : `
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:48px">Bought</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th class="num">Est. Unit (₹)</th>
                    <th class="num">Est. Line Total</th>
                    <th class="num">Actual Paid (₹)</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${list.items.map((it) => `
                    <tr class="${it.purchased ? "item-purchased-row" : ""}">
                      <td><input type="checkbox" aria-label="Mark ${R.escapeHTML(it.productName)} purchased" data-toggle-item="${it.id}" ${it.purchased ? "checked" : ""} ${itemEditingDisabled}></td>
                      <td><input class="inline-product-input" type="text" value="${R.escapeHTML(it.productName)}" aria-label="Expected product name" data-name-item="${it.id}" ${itemEditingDisabled}></td>
                      <td><input class="inline-qty-input" type="number" min="0.1" step="0.1" value="${it.quantity}" aria-label="Quantity for ${R.escapeHTML(it.productName)}" data-qty-item="${it.id}" ${itemEditingDisabled}></td>
                      <td>
                        <select class="inline-unit-select" aria-label="Unit for ${R.escapeHTML(it.productName)}" data-unit-item="${it.id}" ${itemEditingDisabled}>
                          ${units.map((u) => `<option value="${u}" ${it.unit === u ? "selected" : ""}>${u}</option>`).join("")}
                        </select>
                      </td>
                      <td class="num"><input class="inline-qty-input" style="width:88px" type="number" min="0" step="0.01" value="${R.paiseToRupeesString(it.estimatedUnitPaise)}" aria-label="Estimated unit price in rupees for ${R.escapeHTML(it.productName)}" data-est-item="${it.id}" ${itemEditingDisabled}></td>
                      <td class="num">${R.formatPaise(Math.round(it.quantity * it.estimatedUnitPaise))}</td>
                      <td class="num">
                        <input class="inline-qty-input" style="width:88px" type="number" min="0" step="0.01" value="${R.paiseToRupeesString(it.actualPaidPaise)}" aria-label="Actual paid in rupees for ${R.escapeHTML(it.productName)}" data-actual-item="${it.id}" ${itemEditingDisabled}>
                      </td>
                      <td><button type="button" class="action-link danger" data-remove-item="${it.id}" ${itemEditingDisabled}>Remove</button></td>
                    </tr>`).join("")}
                </tbody>
              </table>`}
            </section>
          `;

          document.getElementById("backToListsBtn").addEventListener("click", () => { window.NammaListState.lists.detailId = null; this.render(); });
          document.getElementById("detailStatusSelect").addEventListener("change", async (e) => {
            try {
              await window.NammaListAPI.updateShoppingList(listId, { status: e.target.value });
              UI.showToast(`List status updated to ${e.target.value}.`);
              await this.renderDetail(listId);
            } catch (error) {
              UI.showToast(`Unable to update shopping list: ${error.message}`);
              await this.renderDetail(listId);
            }
          });
          document.getElementById("detailEditBtn").addEventListener("click", () => this.openEditDialog(listId));
          document.getElementById("detailDupBtn").addEventListener("click", () => this.duplicateList(listId, true));

          document.getElementById("addItemForm").addEventListener("submit", async (e) => {
            e.preventDefault();
            const productName = document.getElementById("addItemProduct").value.trim();
            const qty = Number(document.getElementById("addItemQty").value);
            const unit = document.getElementById("addItemUnit").value;
            const estPaise = R.rupeesToPaise(document.getElementById("addItemEst").value || 0);
            if (!productName) {
              UI.showToast("Enter the customer's expected product name.");
              document.getElementById("addItemProduct").focus();
              return;
            }
            if (!Number.isFinite(qty) || qty <= 0) { UI.showToast("Enter a valid quantity greater than 0."); return; }
            if (estPaise === null) { UI.showToast("Enter a valid estimated price."); return; }
            try {
              const updated = await window.NammaListAPI.addListItem(listId, {
                productId: null,
                productName,
                categoryId: null,
                quantity: qty,
                unit,
                estimatedUnitPaise: estPaise
              });
              this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
              if (!(this._lists || []).some((item) => item.id === updated.id)) this._lists.push(updated);
              UI.showToast(`Added ${productName} to list.`);
              await this.renderDetail(listId);
            } catch (err) {
              UI.showToast(err.message);
            }
          });

          main.querySelectorAll("[data-toggle-item]").forEach((cb) => {
            cb.addEventListener("change", async () => {
              const item = list.items.find((i) => i.id === cb.dataset.toggleItem);
              const nextPurchased = cb.checked;
              try {
                const updated = await window.NammaListAPI.updateListItem(listId, item.id, {
                  purchased: nextPurchased,
                  actualPaidPaise: nextPurchased ? item.actualPaidPaise : 0
                });
                this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
                await this.renderDetail(listId);
              } catch (err) {
                UI.showToast(err.message);
                await this.renderDetail(listId);
              }
            });
          });
          main.querySelectorAll("[data-name-item]").forEach((inp) => {
            inp.addEventListener("change", async () => {
              const productName = inp.value.trim();
              if (!productName) {
                UI.showToast("Expected product name is required.");
                await this.renderDetail(listId);
                return;
              }
              try {
                const updated = await window.NammaListAPI.updateListItem(listId, inp.dataset.nameItem, { productName });
                this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
                await this.renderDetail(listId);
              } catch (err) {
                UI.showToast(err.message);
                await this.renderDetail(listId);
              }
            });
          });
          main.querySelectorAll("[data-est-item]").forEach((inp) => {
            inp.addEventListener("change", async () => {
              const paise = R.rupeesToPaise(inp.value);
              if (paise === null) {
                UI.showToast("Enter a valid estimated unit price.");
                await this.renderDetail(listId);
                return;
              }
              try {
                const updated = await window.NammaListAPI.updateListItem(listId, inp.dataset.estItem, { estimatedUnitPaise: paise });
                this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
                await this.renderDetail(listId);
              } catch (err) {
                UI.showToast(err.message);
                await this.renderDetail(listId);
              }
            });
          });
          main.querySelectorAll("[data-qty-item]").forEach((inp) => {
            inp.addEventListener("change", async () => {
              const val = Number(inp.value);
              if (!Number.isFinite(val) || val <= 0) { UI.showToast("Quantity must be greater than 0."); await this.renderDetail(listId); return; }
              try {
                const updated = await window.NammaListAPI.updateListItem(listId, inp.dataset.qtyItem, { quantity: val });
                this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
                await this.renderDetail(listId);
              } catch (err) {
                UI.showToast(err.message);
                await this.renderDetail(listId);
              }
            });
          });
          main.querySelectorAll("[data-unit-item]").forEach((sel) => {
            sel.addEventListener("change", async () => {
              try {
                const updated = await window.NammaListAPI.updateListItem(listId, sel.dataset.unitItem, { unit: sel.value });
                this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
                await this.renderDetail(listId);
              } catch (err) {
                UI.showToast(err.message);
                await this.renderDetail(listId);
              }
            });
          });
          main.querySelectorAll("[data-actual-item]").forEach((inp) => {
            inp.addEventListener("change", async () => {
              const paise = R.rupeesToPaise(inp.value);
              if (paise === null) { UI.showToast("Enter a valid actual amount."); await this.renderDetail(listId); return; }
              try {
                const updated = await window.NammaListAPI.updateListItem(listId, inp.dataset.actualItem, { actualPaidPaise: paise });
                this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
                await this.renderDetail(listId);
              } catch (err) {
                UI.showToast(err.message);
                await this.renderDetail(listId);
              }
            });
          });
          main.querySelectorAll("[data-remove-item]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              try {
                const updated = await window.NammaListAPI.removeListItem(listId, btn.dataset.removeItem);
                this._lists = (this._lists || []).map((item) => item.id === updated.id ? updated : item);
                UI.showToast("Item removed from list.");
                await this.renderDetail(listId);
              } catch (err) {
                UI.showToast(err.message);
                await this.renderDetail(listId);
              }
            });
          });

          document.getElementById("recordPurchaseBtn").addEventListener("click", () => {
            const purchasedItems = list.items.filter((i) => i.purchased);
            if (!purchasedItems.length) return;
            UI.openDialog({
              title: "Record Completed Purchase",
              description: `Create a historical purchase snapshot from the ${purchasedItems.length} purchased item(s) (${R.formatPaise(actTotal)} actual total).`,
              icon: "▤",
              confirmText: "Save Purchase Record",
              fields: `
                <div class="form-field"><label for="purShop">Shop Name (optional)</label><input id="purShop" type="text" placeholder="e.g. Sri Lakshmi Stores"></div>
                <div class="form-field"><label for="purDate">Purchase Date</label><input id="purDate" type="date" value="${P.todayISO()}" required></div>`,
              onConfirm: async () => {
                const shopName = document.getElementById("purShop").value.trim();
                const purchaseDate = document.getElementById("purDate").value || P.todayISO();
                try {
                  await window.NammaListAPI.recordPurchase({ sourceListId: list.id, shopName, purchaseDate });
                } catch (err) {
                  UI.showToast(err.message);
                  return;
                }
                UI.closeDialog();
                UI.showToast("Completed purchase recorded in MongoDB.");
                await this.renderDetail(listId);
              }
            });
          });
        },

        openCreateDialog(onDone) {
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          UI.openDialog({
            title: "Create Shopping List",
            description: "Create a shopping list saved to MongoDB.",
            icon: "＋",
            confirmText: "Create List",
            fields: `
              <div class="form-field"><label for="listNameInput">List Name *</label><input id="listNameInput" type="text" required placeholder="e.g. Weekend Groceries"><span class="field-error" id="listNameInputError"></span></div>
              <div class="form-field"><label for="listStatusInput">Initial Status</label><select id="listStatusInput"><option value="Draft">Draft</option><option value="Active" selected>Active</option></select></div>
              <div class="form-field"><label for="listNotesInput">Notes (optional)</label><input id="listNotesInput" type="text" placeholder="Optional trip notes"></div>`,
            onConfirm: async () => {
              const fields = document.getElementById("actionDialogFields");
              V.clearErrors(fields);
              const name = document.getElementById("listNameInput").value.trim();
              if (!name) { V.setError("listNameInput", "List name is required."); return; }
              const status = document.getElementById("listStatusInput").value;
              const notes = document.getElementById("listNotesInput").value;
              try {
                const created = await window.NammaListAPI.createShoppingList({ name, notes });
                let saved = created;
                if (status === "Active") {
                  try {
                    saved = await window.NammaListAPI.updateShoppingList(created.id, { status });
                  } catch (error) {
                    UI.closeDialog();
                    await this.render();
                    UI.showToast(`Created "${created.name}" as Draft, but could not activate it: ${error.message}`);
                    if (onDone) await onDone();
                    return;
                  }
                }
                UI.closeDialog();
                UI.showToast(`Created "${saved.name}".`);
                if (onDone) await onDone();
                else await this.render();
              } catch (error) {
                UI.showToast(`Unable to create shopping list: ${error.message}`);
              }
            }
          });
        },

        async openEditDialog(id) {
          const R = window.NammaListRules;
          const UI = window.NammaListUI;
          const V = window.NammaListValidation;
          let list;
          try {
            list = await window.NammaListAPI.getShoppingList(id);
          } catch (error) {
            UI.showToast(`Unable to load shopping list: ${error.message}`);
            return;
          }
          UI.openDialog({
            title: "Edit Shopping List",
            description: "Update list name, status, or notes.",
            icon: "✎",
            confirmText: "Save Changes",
            fields: `
              <div class="form-field"><label for="editListName">List Name *</label><input id="editListName" type="text" value="${R.escapeHTML(list.name)}" required><span class="field-error" id="editListNameError"></span></div>
              <div class="form-field"><label for="editListStatus">Status</label><select id="editListStatus">${["Draft", "Active", "Completed"].map((s) => `<option value="${s}" ${list.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
              <div class="form-field"><label for="editListNotes">Notes</label><input id="editListNotes" type="text" value="${R.escapeHTML(list.notes || "")}"></div>`,
            onConfirm: async () => {
              V.clearErrors(document.getElementById("actionDialogFields"));
              const name = document.getElementById("editListName").value.trim();
              if (!name) { V.setError("editListName", "List name is required."); return; }
              try {
                await window.NammaListAPI.updateShoppingList(id, {
                  name,
                  status: document.getElementById("editListStatus").value,
                  notes: document.getElementById("editListNotes").value
                });
                UI.closeDialog();
                UI.showToast("Shopping list updated.");
                await this.render();
              } catch (error) {
                UI.showToast(`Unable to update shopping list: ${error.message}`);
              }
            }
          });
        },

        async openDeleteDialog(id) {
          const UI = window.NammaListUI;
          let list;
          try {
            list = await window.NammaListAPI.getShoppingList(id);
          } catch (error) {
            UI.showToast(`Unable to load shopping list: ${error.message}`);
            return;
          }
          UI.openDialog({
            title: "Delete Shopping List?",
            description: `Delete "${list.name}" and its ${list.items.length} item(s)? This cannot be undone.`,
            icon: "♲",
            danger: true,
            confirmText: "Delete List",
            onConfirm: async () => {
              try {
                await window.NammaListAPI.deleteShoppingList(id);
                if (window.NammaListState.lists.detailId === id) window.NammaListState.lists.detailId = null;
                UI.closeDialog();
                UI.showToast(`Deleted "${list.name}".`);
                await this.render();
              } catch (error) {
                UI.showToast(`Unable to delete shopping list: ${error.message}`);
              }
            }
          });
        }
      };

      /* =========================================================================
       * 8. MODULE 2: PRODUCT CATALOGUE
       * ========================================================================= */
