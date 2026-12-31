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
              ${window.NammaListUI.demoBanner("Your signed-in account data is saved to MongoDB.")}
              <section class="table-card" style="padding:20px">
                <h3 style="margin-top:0">Account & Data</h3>
                <p style="color:var(--muted)">Your shopping lists, purchases, categories, products, and price records are linked to your signed-in account.</p>
                <p style="color:var(--muted);margin-bottom:0">Sign out from the profile menu to end this session.</p>
              </section>`;
          }
        }
      };
