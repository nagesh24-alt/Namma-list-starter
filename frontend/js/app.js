window.NammaListApp = {
        init() {
          window.NammaListNavigation.init();
          window.NammaListSearch.init();
          window.NammaListUIStates.init();
          this.bindDialogs();
          window.NammaListNavigation.navigate("Dashboard");
        },

        getGreetingPeriod(date) {
          const h = date.getHours();
          if (h < 12) return "morning";
          if (h < 17) return "afternoon";
          return "evening";
        },

        setDemoState(state) {
          const shell = document.getElementById("appShell");
          document.querySelector(".connection-lost")?.remove();
          if (state === "collapsed") { shell.classList.add("collapsed"); window.NammaListDashboard.render(); return; }
          shell.classList.remove("collapsed");
          if (state === "dashboard") { window.NammaListDashboard.render(); return; }
          if (state === "loading") {
            document.getElementById("summaryGrid").innerHTML = Array.from({ length: 4 }, () => `<article class="summary-card"><div class="summary-icon">●</div><div class="summary-copy"><div class="skeleton" style="width:90px"></div><strong>&nbsp;</strong></div></article>`).join("");
            document.getElementById("dashboardGrid").innerHTML = `<article class="table-card"><div class="card-header"><h3>Recent Shopping Lists</h3></div><table class="data-table loading-table"><tbody>${Array.from({ length: 5 }, () => "<tr>" + "<td><div class='skeleton'></div></td>".repeat(5) + "</tr>").join("")}</tbody></table></article>${window.NammaListDashboard.quickActionsMarkup()}`;
            return;
          }
          if (state === "error") {
            document.querySelector(".header-actions").insertAdjacentHTML("beforebegin", `<span class="connection-lost">Connection lost (Demo)</span>`);
            document.getElementById("dashboardGrid").innerHTML = `<article class="table-card"><div class="card-header"><h3>Recent Shopping Lists</h3></div><div class="error-state"><div class="error-state-inner"><div class="error-icon">!</div><h4>Simulated backend error</h4><p>Demo error state. Retry returns to the sample dashboard.</p><button class="button primary" type="button" id="retryDemoBtn">↻ Retry</button></div></div></article>${window.NammaListDashboard.quickActionsMarkup()}`;
            document.getElementById("retryDemoBtn").addEventListener("click", () => this.setDemoState("dashboard"));
            return;
          }
          if (state === "empty") {
            document.getElementById("dashboardGrid").innerHTML = `<article class="table-card"><div class="card-header"><h3>Recent Shopping Lists</h3></div><div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">☷</div><h4>No shopping lists yet</h4><p>Create a list to plan your next trip.</p></div></div></article>${window.NammaListDashboard.quickActionsMarkup()}`;
            return;
          }
          if (state === "search") {
            const inp = document.getElementById("globalSearch");
            inp.value = "ragi flour";
            window.NammaListSearch.updatePanel("ragi flour");
          }
        },

        bindDialogs() {
          document.getElementById("actionCancel").addEventListener("click", () => window.NammaListUI.closeDialog());
          document.getElementById("actionForm").addEventListener("submit", (e) => {
            e.preventDefault();
            if (typeof window.NammaListUI.dialogAction === "function") window.NammaListUI.dialogAction();
          });
        }
      };

document.addEventListener("DOMContentLoaded", () => window.NammaListApp.init());
