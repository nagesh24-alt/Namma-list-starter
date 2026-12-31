window.NammaListRules = {
        getUnits() { return ["kg", "g", "L", "ml", "pcs", "pack", "dozen", "box"]; },

        todayISO() {
          const now = new Date();
          return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
        },

        ALLOWED_PRICE_SOURCES: [
          { value: "shopkeeper_quoted", label: "Shopkeeper Quoted" },
          { value: "customer_estimate", label: "Customer Estimate" }
        ],

        escapeHTML(value) {
          return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
        },

        formatPaise(paise) {
          const rupees = (Number(paise) || 0) / 100;
          return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
            maximumFractionDigits: 2
          }).format(rupees);
        },

        rupeesToPaise(rupeesInput) {
          const num = Number(rupeesInput);
          if (!Number.isFinite(num) || num < 0) return null;
          return Math.round(num * 100);
        },

        paiseToRupeesString(paise) {
          return ((Number(paise) || 0) / 100).toFixed(2).replace(/\.00$/, "");
        },

        formatDate(iso) {
          if (!iso) return "—";
          const d = new Date(`${iso}T00:00:00`);
          if (Number.isNaN(d.getTime())) return iso;
          return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
        },

        calcEstimatedTotalPaise(list) {
          return (list.items || []).reduce((sum, item) => sum + Math.round((item.quantity || 0) * (item.estimatedUnitPaise || 0)), 0);
        },

        calcActualTotalPaise(list) {
          return (list.items || []).reduce((sum, item) => sum + (item.purchased ? (item.actualPaidPaise || 0) : 0), 0);
        },

        calcPurchaseTotalPaise(purchase) {
          return (purchase.items || []).reduce((sum, item) => sum + (item.actualPaidPaise || 0), 0);
        },

        isDuplicateProductName(name, products, excludeId = null) {
          const norm = name.trim().toLowerCase();
          return products.some((p) => p.id !== excludeId && p.name.trim().toLowerCase() === norm);
        },

        isDuplicateCategoryName(name, categories, excludeId = null) {
          const norm = name.trim().toLowerCase();
          return categories.some((c) => c.id !== excludeId && c.name.trim().toLowerCase() === norm);
        },

        priceSourceLabel(source) {
          return source === "shopkeeper_quoted" ? "Shopkeeper Quoted" : "Customer Estimate";
        },

        buildCSV(headers, rows) {
          const esc = (cell) => {
            const s = String(cell ?? "");
            return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
          };
          return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
        },

        downloadCSV(filename, csvContent) {
          const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      };

      /* =========================================================================
       * 3. FORM VALIDATION UTILITIES
       * ========================================================================= */

window.NammaListValidation = {
        clearErrors(container) {
          container.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
          container.querySelectorAll(".field-error").forEach((el) => { el.textContent = ""; });
        },
        setError(fieldId, message) {
          const input = document.getElementById(fieldId);
          const err = document.getElementById(`${fieldId}Error`);
          if (input) input.setAttribute("aria-invalid", "true");
          if (err) err.textContent = message;
        }
      };

      /* =========================================================================
       * 4. UI STATE STORE
       * ========================================================================= */

window.NammaListState = {
        activeSection: "Dashboard",
        dashboardMode: "dashboard", // dashboard | collapsed | empty | loading | error | search
        lists: { search: "", status: "All", sortBy: "createdDate", sortDir: "desc", page: 1, pageSize: 5, detailId: null, loading: false },
        catalogue: { search: "", categoryId: "All", status: "Active", sortBy: "name", sortDir: "asc", page: 1, pageSize: 5, detailId: null },
        categories: { search: "", status: "All", sortBy: "name", sortDir: "asc", page: 1, pageSize: 6 },
        prices: { search: "", productId: "All", source: "All", dateFrom: "", dateTo: "", sortBy: "recordedDate", sortDir: "desc", page: 1, pageSize: 5 },
        purchases: { search: "", dateFrom: "", dateTo: "", sortBy: "purchaseDate", sortDir: "desc", page: 1, pageSize: 5, detailId: null },
        reports: { dateFrom: "", dateTo: "" }
      };

      /* =========================================================================
       * 5. REUSABLE UI COMPONENTS (Tables, Pagination, Dialogs, Toasts)
       * ========================================================================= */

window.NammaListUI = {
        toastTimer: null,
        dialogAction: null,

        showToast(message) {
          const toast = document.getElementById("toast");
          toast.textContent = message;
          toast.hidden = false;
          clearTimeout(this.toastTimer);
          this.toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
        },

        openDialog({ title, description, icon = "✓", danger = false, confirmText = "Confirm", fields = "", onConfirm }) {
          const dialog = document.getElementById("actionDialog");
          document.getElementById("actionDialogTitle").textContent = title;
          document.getElementById("actionDialogDescription").textContent = description;
          const iconEl = document.getElementById("actionDialogIcon");
          iconEl.textContent = icon;
          iconEl.className = `modal-icon${danger ? " danger" : ""}`;
          document.getElementById("actionDialogFields").innerHTML = fields;
          const confirmBtn = document.getElementById("actionConfirm");
          confirmBtn.textContent = confirmText;
          confirmBtn.className = `button ${danger ? "danger" : "primary"}`;
          this.dialogAction = onConfirm;
          dialog.showModal();
          const firstField = document.getElementById("actionDialogFields").querySelector("input, select, textarea");
          (firstField || confirmBtn).focus();
        },

        closeDialog() {
          document.getElementById("actionDialog").close();
          this.dialogAction = null;
        },

        demoBanner(text, isWarning = false) {
          return `<div class="demo-banner${isWarning ? " warning" : ""}" role="note">
            <span>${isWarning ? "<strong>Note:</strong> " : ""}${window.NammaListRules.escapeHTML(text)}</span>
          </div>`;
        },

        sortHeader(label, key, stateObj, alignRight = false) {
          const active = stateObj.sortBy === key;
          const dir = active ? stateObj.sortDir : "none";
          const arrow = active ? (stateObj.sortDir === "asc" ? "▲" : "▼") : "↕";
          const ariaSort = active ? (stateObj.sortDir === "asc" ? "ascending" : "descending") : "none";
          return `<th class="${alignRight ? "num" : ""}" aria-sort="${ariaSort}">
            <button type="button" class="sort-btn" data-sort-key="${key}">
              <span>${label}</span><span class="sort-indicator" aria-hidden="true">${arrow}</span>
            </button>
          </th>`;
        },

        sortRows(rows, sortBy, sortDir, accessorMap) {
          const dir = sortDir === "asc" ? 1 : -1;
          const get = accessorMap[sortBy] || ((r) => r[sortBy]);
          return [...rows].sort((a, b) => {
            const va = get(a);
            const vb = get(b);
            if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
            return String(va ?? "").localeCompare(String(vb ?? "")) * dir;
          });
        },

        paginate(rows, stateObj) {
          const total = rows.length;
          const totalPages = Math.max(1, Math.ceil(total / stateObj.pageSize));
          if (stateObj.page > totalPages) stateObj.page = totalPages;
          if (stateObj.page < 1) stateObj.page = 1;
          const start = (stateObj.page - 1) * stateObj.pageSize;
          return {
            items: rows.slice(start, start + stateObj.pageSize),
            total,
            totalPages,
            start: total === 0 ? 0 : start + 1,
            end: Math.min(total, start + stateObj.pageSize)
          };
        },

        paginationMarkup(pageInfo, stateObj) {
          return `<div class="pagination-bar">
            <span>Showing ${pageInfo.start}–${pageInfo.end} of ${pageInfo.total} records</span>
            <div class="pagination-controls">
              <label for="pageSizeSelect" class="filter-label">Rows:</label>
              <select id="pageSizeSelect" class="filter-select" aria-label="Rows per page" style="height:28px;font-size:12px;">
                ${[5, 10, 25].map((n) => `<option value="${n}" ${stateObj.pageSize === n ? "selected" : ""}>${n}</option>`).join("")}
              </select>
              <button type="button" class="button sm secondary" data-page="${stateObj.page - 1}" ${stateObj.page <= 1 ? "disabled" : ""}>Prev</button>
              <span>Page ${stateObj.page} of ${pageInfo.totalPages}</span>
              <button type="button" class="button sm secondary" data-page="${stateObj.page + 1}" ${stateObj.page >= pageInfo.totalPages ? "disabled" : ""}>Next</button>
            </div>
          </div>`;
        },

        bindTableControls(container, stateObj, rerender) {
          container.querySelectorAll("[data-sort-key]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const key = btn.dataset.sortKey;
              if (stateObj.sortBy === key) stateObj.sortDir = stateObj.sortDir === "asc" ? "desc" : "asc";
              else { stateObj.sortBy = key; stateObj.sortDir = "asc"; }
              rerender();
            });
          });
          container.querySelectorAll("[data-page]").forEach((btn) => {
            btn.addEventListener("click", () => {
              stateObj.page = Number(btn.dataset.page);
              rerender();
            });
          });
          const sizeSel = container.querySelector("#pageSizeSelect");
          if (sizeSel) {
            sizeSel.addEventListener("change", () => {
              stateObj.pageSize = Number(sizeSel.value);
              stateObj.page = 1;
              rerender();
            });
          }
        }
      };

      /* =========================================================================
       * 6. DASHBOARD MODULE (Preserved & Connected)
       * ========================================================================= */
