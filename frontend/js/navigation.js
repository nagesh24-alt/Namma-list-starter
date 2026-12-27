window.NammaListNavigation = {
        init() {
          const appShell = document.getElementById("appShell");
          const toggle = document.getElementById("sidebarToggle");
          const navItems = [...document.querySelectorAll(".nav-item")];

          toggle.addEventListener("click", () => {
            const collapsed = appShell.classList.toggle("collapsed");
            toggle.setAttribute("aria-expanded", String(!collapsed));
            toggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
            toggle.textContent = collapsed ? "»" : "«";
          });

          navItems.forEach((item) => {
            item.addEventListener("click", () => this.navigate(item.dataset.section));
          });
        },

        navigate(section) {
          window.NammaListState.activeSection = section;
          document.querySelectorAll(".nav-item").forEach((nav) => {
            const active = nav.dataset.section === section;
            nav.classList.toggle("active", active);
            if (active) nav.setAttribute("aria-current", "page");
            else nav.removeAttribute("aria-current");
          });
          document.getElementById("topbarTitle").textContent = section === "Dashboard" ? "NammaList Dashboard" : section;

          if (section === "Dashboard") window.NammaListDashboard.render();
          else if (section === "Shopping Lists") window.NammaListShoppingLists.render();
          else if (section === "Product Catalogue") window.NammaListCatalogue.render();
          else if (section === "Categories") window.NammaListCategories.render();
          else if (section === "Price History") window.NammaListPriceHistory.render();
          else if (section === "Purchase History") window.NammaListPurchaseHistory.render();
          else if (section === "Reports") window.NammaListReports.render();
          else if (section === "Settings") {
            document.getElementById("mainContent").innerHTML = `
              ${window.NammaListUI.demoBanner("Application Settings & Backend Integration Status")}
              <section class="table-card" style="padding:20px">
                <h3 style="margin-top:0">Environment & Data Provider</h3>
                <p style="color:var(--muted)">Running in local interactive demo mode (<code>NammaListDemoProvider</code>). All six modules are wired to an isolated data-access layer ready for FastAPI <code>/api/v1/</code> integration.</p>
                <p style="color:var(--muted);margin-bottom:0">Customer data is demo-only; no signed-in account identity is configured.</p>
              </section>`;
          }
        }
      };
