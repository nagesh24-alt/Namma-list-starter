window.NammaListSearch = {
        requestId: 0,
        init() {
          const input = document.getElementById("globalSearch");
          const wrap = input.closest(".search-wrap");
          const panel = document.createElement("div");
          panel.id = "searchResultsPanel";
          panel.className = "search-results-panel";
          panel.hidden = true;
          wrap.appendChild(panel);

          input.addEventListener("input", () => this.updatePanel(input.value));
          input.addEventListener("keydown", (e) => {
            if (e.key === "Escape") { input.value = ""; panel.hidden = true; }
          });
          document.addEventListener("click", (e) => {
            if (!e.target.closest(".search-wrap")) panel.hidden = true;
          });
        },

        async updatePanel(query) {
          const panel = document.getElementById("searchResultsPanel");
          const R = window.NammaListRules;
          const q = query.trim().toLowerCase();
          const requestId = ++this.requestId;
          if (!q) { panel.hidden = true; return; }
          panel.innerHTML = `<div class="search-no-results"><strong>Searching…</strong></div>`;
          panel.hidden = false;

          let lists;
          let prods;
          let prices;
          try {
            [lists, prods, prices] = await Promise.all([
              window.NammaListAPI.listShoppingLists(),
              window.NammaListAPI.listProducts(),
              window.NammaListAPI.listPriceRecords()
            ]);
          } catch (error) {
            if (requestId !== this.requestId) return;
            panel.innerHTML = `<div class="search-no-results"><strong>Search is unavailable</strong><span>${R.escapeHTML(error.message)}</span></div>`;
            return;
          }
          if (requestId !== this.requestId || !document.getElementById("globalSearch").value.trim()) return;
          lists = lists.filter((l) => l.name.toLowerCase().includes(q));
          prods = prods.filter((p) => p.name.toLowerCase().includes(q));
          prices = prices.filter((r) => r.productName.toLowerCase().includes(q) || (r.shopName || "").toLowerCase().includes(q));

          if (!lists.length && !prods.length && !prices.length) {
            panel.innerHTML = `<div class="search-no-results"><div class="search-empty-icon">⌕</div><strong>No results for "${R.escapeHTML(query)}"</strong><span>Check spelling or add it to your catalogue.</span><button type="button" id="searchAddProdBtn">Add product to catalogue</button></div>`;
            panel.hidden = false;
            document.getElementById("searchAddProdBtn").addEventListener("click", () => {
              panel.hidden = true;
              window.NammaListCatalogue.openProductDialog(null, () => window.NammaListNavigation.navigate("Product Catalogue"));
            });
            return;
          }

          panel.innerHTML = `
            <strong class="search-panel-title">Global Results</strong>
            ${lists.slice(0, 3).map((l) => `<button type="button" class="search-result" data-go-list="${l.id}"><span>☷</span><span><strong>${R.escapeHTML(l.name)}</strong><small>Shopping List · ${l.status}</small></span></button>`).join("")}
            ${prods.slice(0, 3).map((p) => `<button type="button" class="search-result" data-go-prod="${p.id}"><span>◇</span><span><strong>${R.escapeHTML(p.name)}</strong><small>Catalogue · ${p.defaultUnit}</small></span></button>`).join("")}
            ${prices.slice(0, 2).map((r) => `<button type="button" class="search-result" data-go-price="${r.id}"><span>◷</span><span><strong>${R.escapeHTML(r.productName)}</strong><small>Price · ${R.formatPaise(r.pricePaise)}</small></span></button>`).join("")}
          `;
          panel.hidden = false;
          panel.querySelectorAll("[data-go-list]").forEach((b) => b.addEventListener("click", () => {
            panel.hidden = true;
            window.NammaListState.lists.detailId = b.dataset.goList;
            window.NammaListNavigation.navigate("Shopping Lists");
          }));
          panel.querySelectorAll("[data-go-prod]").forEach((b) => b.addEventListener("click", () => {
            panel.hidden = true;
            window.NammaListState.catalogue.detailId = b.dataset.goProd;
            window.NammaListNavigation.navigate("Product Catalogue");
          }));
          panel.querySelectorAll("[data-go-price]").forEach((b) => b.addEventListener("click", () => {
            panel.hidden = true;
            window.NammaListNavigation.navigate("Price History");
          }));
        }
      };
