window.NammaListUIStates = {
        init() {
          const notifBtn = document.getElementById("notificationButton");
          const notifPanel = document.getElementById("notificationPanel");
          const profBtn = document.getElementById("profileButton");
          const profPanel = document.getElementById("profilePanel");

          notifBtn.addEventListener("click", () => {
            const open = notifPanel.hidden;
            notifPanel.hidden = !open;
            notifBtn.setAttribute("aria-expanded", String(open));
          });
          profBtn.addEventListener("click", () => {
            const open = profPanel.hidden;
            profPanel.hidden = !open;
            profBtn.setAttribute("aria-expanded", String(open));
          });
          document.addEventListener("click", (e) => {
            if (!e.target.closest(".notification-button") && !e.target.closest(".notification-panel")) { notifPanel.hidden = true; notifBtn.setAttribute("aria-expanded", "false"); }
            if (!e.target.closest(".profile-button") && !e.target.closest(".profile-panel")) { profPanel.hidden = true; profBtn.setAttribute("aria-expanded", "false"); }
          });
        },

        bindDemoMenu() {
          const demoBtn = document.getElementById("demoMenuButton");
          const demoMenu = document.getElementById("demoMenu");
          if (!demoBtn || !demoMenu) return;
          const closeMenu = () => {
            demoMenu.hidden = true;
            demoBtn.setAttribute("aria-expanded", "false");
          };
          demoBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const open = demoMenu.hidden;
            demoMenu.hidden = !open;
            demoBtn.setAttribute("aria-expanded", String(open));
          });
          demoMenu.querySelectorAll("[data-demo]").forEach((b) => {
            b.addEventListener("click", () => {
              closeMenu();
              window.NammaListApp.setDemoState(b.dataset.demo);
            });
          });
          document.addEventListener("click", (e) => {
            if (!e.target.closest(".demo-menu-wrap")) closeMenu();
          });
          document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && !demoMenu.hidden) {
              closeMenu();
              demoBtn.focus();
            }
          });
        }
      };
