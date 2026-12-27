window.NammaListDemoProvider = (() => {
        const CUSTOMER = { id: "demo_customer", name: "Demo Customer" };
        const UNITS = ["kg", "g", "L", "ml", "pcs", "pack", "dozen", "box"];

        let categories = [
          { id: "cat_grains", customerId: CUSTOMER.id, name: "Grains & Pulses", status: "Active", createdDate: "2026-11-01" },
          { id: "cat_dairy", customerId: CUSTOMER.id, name: "Dairy & Bakery", status: "Active", createdDate: "2026-11-01" },
          { id: "cat_veg", customerId: CUSTOMER.id, name: "Vegetables & Fruits", status: "Active", createdDate: "2026-11-02" },
          { id: "cat_oil", customerId: CUSTOMER.id, name: "Oils & Spices", status: "Active", createdDate: "2026-11-03" },
          { id: "cat_clean", customerId: CUSTOMER.id, name: "Household & Cleaning", status: "Active", createdDate: "2026-11-05" },
          { id: "cat_beverages", customerId: CUSTOMER.id, name: "Beverages", status: "Archived", createdDate: "2026-11-10" }
        ];

        let products = [
          { id: "prod_toor", customerId: CUSTOMER.id, name: "Toor Dal", categoryId: "cat_grains", defaultUnit: "kg", status: "Active", createdDate: "2026-11-02" },
          { id: "prod_ponni", customerId: CUSTOMER.id, name: "Ponni Rice", categoryId: "cat_grains", defaultUnit: "kg", status: "Active", createdDate: "2026-11-02" },
          { id: "prod_milk", customerId: CUSTOMER.id, name: "Nandini Toned Milk", categoryId: "cat_dairy", defaultUnit: "ml", status: "Active", createdDate: "2026-11-03" },
          { id: "prod_oil", customerId: CUSTOMER.id, name: "Sunflower Oil", categoryId: "cat_oil", defaultUnit: "L", status: "Active", createdDate: "2026-11-04" },
          { id: "prod_tomato", customerId: CUSTOMER.id, name: "Tomato", categoryId: "cat_veg", defaultUnit: "kg", status: "Active", createdDate: "2026-11-05" },
          { id: "prod_onion", customerId: CUSTOMER.id, name: "Red Onion", categoryId: "cat_veg", defaultUnit: "kg", status: "Active", createdDate: "2026-11-05" },
          { id: "prod_curd", customerId: CUSTOMER.id, name: "Fresh Curd", categoryId: "cat_dairy", defaultUnit: "ml", status: "Active", createdDate: "2026-11-06" },
          { id: "prod_detergent", customerId: CUSTOMER.id, name: "Detergent Powder", categoryId: "cat_clean", defaultUnit: "kg", status: "Active", createdDate: "2026-11-08" },
          { id: "prod_bread", customerId: CUSTOMER.id, name: "Whole Wheat Bread", categoryId: "cat_dairy", defaultUnit: "pack", status: "Active", createdDate: "2026-11-10" },
          { id: "prod_coffee", customerId: CUSTOMER.id, name: "Filter Coffee Powder", categoryId: "cat_beverages", defaultUnit: "g", status: "Archived", createdDate: "2026-11-12" }
        ];

        let shoppingLists = [
          {
            id: "list_weekly",
            customerId: CUSTOMER.id,
            name: "Weekly Groceries",
            status: "Active",
            createdDate: "2026-12-21",
            notes: "Regular weekend kitchen restock",
            items: [
              { id: "li_1", productId: "prod_toor", productName: "Toor Dal", categoryId: "cat_grains", quantity: 2, unit: "kg", estimatedUnitPaise: 16800, actualPaidPaise: 33600, purchased: true },
              { id: "li_2", productId: "prod_milk", productName: "Nandini Toned Milk", categoryId: "cat_dairy", quantity: 2, unit: "pack", estimatedUnitPaise: 2700, actualPaidPaise: 5400, purchased: true },
              { id: "li_3", productId: "prod_tomato", productName: "Tomato", categoryId: "cat_veg", quantity: 2, unit: "kg", estimatedUnitPaise: 3600, actualPaidPaise: 0, purchased: false },
              { id: "li_4", productId: "prod_onion", productName: "Red Onion", categoryId: "cat_veg", quantity: 3, unit: "kg", estimatedUnitPaise: 4200, actualPaidPaise: 0, purchased: false }
            ]
          },
          {
            id: "list_monthly",
            customerId: CUSTOMER.id,
            name: "Monthly Provisions",
            status: "Active",
            createdDate: "2026-12-01",
            notes: "Bulk grains and cooking oil",
            items: [
              { id: "li_5", productId: "prod_ponni", productName: "Ponni Rice", categoryId: "cat_grains", quantity: 10, unit: "kg", estimatedUnitPaise: 6840, actualPaidPaise: 0, purchased: false },
              { id: "li_6", productId: "prod_oil", productName: "Sunflower Oil", categoryId: "cat_oil", quantity: 3, unit: "L", estimatedUnitPaise: 14200, actualPaidPaise: 0, purchased: false },
              { id: "li_7", productId: "prod_detergent", productName: "Detergent Powder", categoryId: "cat_clean", quantity: 2, unit: "kg", estimatedUnitPaise: 19500, actualPaidPaise: 0, purchased: false }
            ]
          },
          {
            id: "list_dinner",
            customerId: CUSTOMER.id,
            name: "Christmas Dinner Supplies",
            status: "Active",
            createdDate: "2026-12-20",
            notes: "Family dinner preparation",
            items: [
              { id: "li_8", productId: "prod_curd", productName: "Fresh Curd", categoryId: "cat_dairy", quantity: 2, unit: "pack", estimatedUnitPaise: 3500, actualPaidPaise: 0, purchased: false },
              { id: "li_9", productId: "prod_bread", productName: "Whole Wheat Bread", categoryId: "cat_dairy", quantity: 2, unit: "pack", estimatedUnitPaise: 4800, actualPaidPaise: 0, purchased: false }
            ]
          },
          {
            id: "list_sunday",
            customerId: CUSTOMER.id,
            name: "Sunday Vegetable Market",
            status: "Completed",
            createdDate: "2026-12-19",
            notes: "Purchased at morning market",
            items: [
              { id: "li_10", productId: "prod_tomato", productName: "Tomato", categoryId: "cat_veg", quantity: 3, unit: "kg", estimatedUnitPaise: 3500, actualPaidPaise: 10800, purchased: true },
              { id: "li_11", productId: "prod_onion", productName: "Red Onion", categoryId: "cat_veg", quantity: 4, unit: "kg", estimatedUnitPaise: 4000, actualPaidPaise: 16800, purchased: true }
            ]
          },
          {
            id: "list_cleaning",
            customerId: CUSTOMER.id,
            name: "Household Cleaning",
            status: "Completed",
            createdDate: "2026-12-14",
            notes: "Monthly utility supplies",
            items: [
              { id: "li_12", productId: "prod_detergent", productName: "Detergent Powder", categoryId: "cat_clean", quantity: 3, unit: "kg", estimatedUnitPaise: 19000, actualPaidPaise: 57000, purchased: true }
            ]
          },
          {
            id: "list_breakfast",
            customerId: CUSTOMER.id,
            name: "Breakfast Essentials",
            status: "Draft",
            createdDate: "2026-12-08",
            notes: "Draft for next week",
            items: [
              { id: "li_13", productId: "prod_milk", productName: "Nandini Toned Milk", categoryId: "cat_dairy", quantity: 4, unit: "pack", estimatedUnitPaise: 2700, actualPaidPaise: 0, purchased: false },
              { id: "li_14", productId: "prod_bread", productName: "Whole Wheat Bread", categoryId: "cat_dairy", quantity: 2, unit: "pack", estimatedUnitPaise: 4800, actualPaidPaise: 0, purchased: false }
            ]
          }
        ];

        let priceRecords = [
          { id: "pr_1", customerId: CUSTOMER.id, productId: "prod_toor", productName: "Toor Dal", quantity: 1, unit: "kg", pricePaise: 16800, source: "shopkeeper_quoted", shopName: "Sri Lakshmi Stores", recordedDate: "2026-12-22" },
          { id: "pr_2", customerId: CUSTOMER.id, productId: "prod_ponni", productName: "Ponni Rice", quantity: 5, unit: "kg", pricePaise: 34200, source: "customer_estimate", shopName: "", recordedDate: "2026-12-21" },
          { id: "pr_3", customerId: CUSTOMER.id, productId: "prod_milk", productName: "Nandini Toned Milk", quantity: 500, unit: "ml", pricePaise: 2700, source: "shopkeeper_quoted", shopName: "Nandini Parlour", recordedDate: "2026-12-21" },
          { id: "pr_4", customerId: CUSTOMER.id, productId: "prod_oil", productName: "Sunflower Oil", quantity: 1, unit: "L", pricePaise: 14200, source: "customer_estimate", shopName: "", recordedDate: "2026-12-19" },
          { id: "pr_5", customerId: CUSTOMER.id, productId: "prod_tomato", productName: "Tomato", quantity: 1, unit: "kg", pricePaise: 3600, source: "shopkeeper_quoted", shopName: "Ravi Vegetables", recordedDate: "2026-12-19" },
          { id: "pr_6", customerId: CUSTOMER.id, productId: "prod_toor", productName: "Toor Dal", quantity: 1, unit: "kg", pricePaise: 16200, source: "shopkeeper_quoted", shopName: "Metro Provisions", recordedDate: "2026-12-05" },
          { id: "pr_7", customerId: CUSTOMER.id, productId: "prod_tomato", productName: "Tomato", quantity: 1, unit: "kg", pricePaise: 4000, source: "customer_estimate", shopName: "", recordedDate: "2026-12-02" }
        ];

        // Completed Purchase History (strictly historical snapshots, never incomplete/estimated lists)
        let purchaseHistory = [
          {
            id: "pur_1",
            customerId: CUSTOMER.id,
            sourceListId: "list_sunday",
            tripName: "Sunday Vegetable Market",
            shopName: "Ravi Vegetables",
            purchaseDate: "2026-12-19",
            items: [
              { productId: "prod_tomato", productName: "Tomato", categoryName: "Vegetables & Fruits", quantity: 3, unit: "kg", actualPaidPaise: 10800 },
              { productId: "prod_onion", productName: "Red Onion", categoryName: "Vegetables & Fruits", quantity: 4, unit: "kg", actualPaidPaise: 16800 }
            ]
          },
          {
            id: "pur_2",
            customerId: CUSTOMER.id,
            sourceListId: "list_cleaning",
            tripName: "Household Cleaning",
            shopName: "Sri Lakshmi Stores",
            purchaseDate: "2026-12-14",
            items: [
              { productId: "prod_detergent", productName: "Detergent Powder", categoryName: "Household & Cleaning", quantity: 3, unit: "kg", actualPaidPaise: 57000 }
            ]
          },
          {
            id: "pur_3",
            customerId: CUSTOMER.id,
            sourceListId: "list_nov_provisions",
            tripName: "November Provisions",
            shopName: "Sri Lakshmi Stores",
            purchaseDate: "2026-11-28",
            items: [
              { productId: "prod_ponni", productName: "Ponni Rice", categoryName: "Grains & Pulses", quantity: 10, unit: "kg", actualPaidPaise: 67500 },
              { productId: "prod_toor", productName: "Toor Dal", categoryName: "Grains & Pulses", quantity: 2, unit: "kg", actualPaidPaise: 32400 },
              { productId: "prod_oil", productName: "Sunflower Oil", categoryName: "Oils & Spices", quantity: 2, unit: "L", actualPaidPaise: 28000 }
            ]
          },
          {
            id: "pur_4",
            customerId: CUSTOMER.id,
            sourceListId: "list_nov_dairy",
            tripName: "Morning Dairy Run",
            shopName: "Nandini Parlour",
            purchaseDate: "2026-11-18",
            items: [
              { productId: "prod_milk", productName: "Nandini Toned Milk", categoryName: "Dairy & Bakery", quantity: 4, unit: "pack", actualPaidPaise: 10800 },
              { productId: "prod_curd", productName: "Fresh Curd", categoryName: "Dairy & Bakery", quantity: 2, unit: "pack", actualPaidPaise: 7000 },
              { productId: "prod_bread", productName: "Whole Wheat Bread", categoryName: "Dairy & Bakery", quantity: 2, unit: "pack", actualPaidPaise: 9600 }
            ]
          }
        ];

        const clone = (v) => JSON.parse(JSON.stringify(v));
        const uid = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const todayISO = () => {
          const now = new Date();
          const year = now.getFullYear();
          const month = String(now.getMonth() + 1).padStart(2, "0");
          const day = String(now.getDate()).padStart(2, "0");
          return `${year}-${month}-${day}`;
        };

        return {
          isDemoMode: true,
          getCustomer: () => clone(CUSTOMER),
          getUnits: () => [...UNITS],
          todayISO,

          // Categories
          listCategories: () => clone(categories),
          createCategory: (name) => {
            const cat = { id: uid("cat"), customerId: CUSTOMER.id, name: name.trim(), status: "Active", createdDate: todayISO() };
            categories.unshift(cat);
            return clone(cat);
          },
          renameCategory: (id, name) => {
            const cat = categories.find((c) => c.id === id);
            if (!cat) return null;
            cat.name = name.trim();
            return clone(cat);
          },
          setCategoryStatus: (id, status) => {
            const cat = categories.find((c) => c.id === id);
            if (!cat) return null;
            cat.status = status;
            return clone(cat);
          },
          deleteCategory: (id, reassignToId = null) => {
            if (reassignToId) {
              products.forEach((p) => { if (p.categoryId === id) p.categoryId = reassignToId; });
              shoppingLists.forEach((l) => l.items.forEach((it) => { if (it.categoryId === id) it.categoryId = reassignToId; }));
            }
            categories = categories.filter((c) => c.id !== id);
            return true;
          },

          // Products
          listProducts: () => clone(products),
          createProduct: ({ name, categoryId, defaultUnit }) => {
            const prod = {
              id: uid("prod"),
              customerId: CUSTOMER.id,
              name: name.trim(),
              categoryId,
              defaultUnit,
              status: "Active",
              createdDate: todayISO()
            };
            products.unshift(prod);
            return clone(prod);
          },
          updateProduct: (id, { name, categoryId, defaultUnit }) => {
            const prod = products.find((p) => p.id === id);
            if (!prod) return null;
            prod.name = name.trim();
            prod.categoryId = categoryId;
            prod.defaultUnit = defaultUnit;
            return clone(prod);
          },
          setProductStatus: (id, status) => {
            const prod = products.find((p) => p.id === id);
            if (!prod) return null;
            prod.status = status;
            return clone(prod);
          },

          // Shopping Lists
          listShoppingLists: () => clone(shoppingLists),
          getShoppingList: (id) => clone(shoppingLists.find((l) => l.id === id) || null),
          createShoppingList: ({ name, status = "Draft", notes = "" }) => {
            const list = {
              id: uid("list"),
              customerId: CUSTOMER.id,
              name: name.trim(),
              status,
              createdDate: todayISO(),
              notes: notes.trim(),
              items: []
            };
            shoppingLists.unshift(list);
            return clone(list);
          },
          updateShoppingList: (id, patch) => {
            const list = shoppingLists.find((l) => l.id === id);
            if (!list) return null;
            if (patch.name !== undefined) list.name = patch.name.trim();
            if (patch.status !== undefined) list.status = patch.status;
            if (patch.notes !== undefined) list.notes = patch.notes.trim();
            return clone(list);
          },
          duplicateShoppingList: (id) => {
            const src = shoppingLists.find((l) => l.id === id);
            if (!src) return null;
            const copy = {
              id: uid("list"),
              customerId: CUSTOMER.id,
              name: `${src.name} (Copy)`,
              status: "Draft",
              createdDate: todayISO(),
              notes: src.notes,
              items: src.items.map((it) => ({
                ...clone(it),
                id: uid("li"),
                purchased: false,
                actualPaidPaise: 0
              }))
            };
            shoppingLists.unshift(copy);
            return clone(copy);
          },
          deleteShoppingList: (id) => {
            shoppingLists = shoppingLists.filter((l) => l.id !== id);
            return true;
          },
          addListItem: (listId, item) => {
            const list = shoppingLists.find((l) => l.id === listId);
            if (!list) return null;
            const newItem = {
              id: uid("li"),
              productId: item.productId || null,
              productName: item.productName.trim(),
              categoryId: item.categoryId || null,
              quantity: Number(item.quantity),
              unit: item.unit,
              estimatedUnitPaise: Math.round(Number(item.estimatedUnitPaise) || 0),
              actualPaidPaise: 0,
              purchased: false
            };
            list.items.push(newItem);
            return clone(newItem);
          },
          updateListItem: (listId, itemId, patch) => {
            const list = shoppingLists.find((l) => l.id === listId);
            const item = list?.items.find((i) => i.id === itemId);
            if (!item) return null;
            if (patch.productName !== undefined) item.productName = patch.productName.trim();
            if (patch.quantity !== undefined) item.quantity = Number(patch.quantity);
            if (patch.unit !== undefined) item.unit = patch.unit;
            if (patch.estimatedUnitPaise !== undefined) item.estimatedUnitPaise = Math.round(Number(patch.estimatedUnitPaise));
            if (patch.actualPaidPaise !== undefined) item.actualPaidPaise = Math.round(Number(patch.actualPaidPaise));
            if (patch.purchased !== undefined) item.purchased = Boolean(patch.purchased);
            return clone(item);
          },
          removeListItem: (listId, itemId) => {
            const list = shoppingLists.find((l) => l.id === listId);
            if (!list) return false;
            list.items = list.items.filter((i) => i.id !== itemId);
            return true;
          },

          // Price History
          listPriceRecords: () => clone(priceRecords),
          createPriceRecord: (rec) => {
            const record = {
              id: uid("pr"),
              customerId: CUSTOMER.id,
              productId: rec.productId || null,
              productName: rec.productName.trim(),
              quantity: Number(rec.quantity),
              unit: rec.unit,
              pricePaise: Math.round(Number(rec.pricePaise)),
              source: rec.source,
              shopName: (rec.shopName || "").trim(),
              recordedDate: rec.recordedDate || todayISO()
            };
            priceRecords.unshift(record);
            return clone(record);
          },
          updatePriceRecord: (id, rec) => {
            const existing = priceRecords.find((r) => r.id === id);
            if (!existing) return null;
            existing.productId = rec.productId ?? existing.productId;
            existing.productName = rec.productName.trim();
            existing.quantity = Number(rec.quantity);
            existing.unit = rec.unit;
            existing.pricePaise = Math.round(Number(rec.pricePaise));
            existing.source = rec.source;
            existing.shopName = (rec.shopName || "").trim();
            existing.recordedDate = rec.recordedDate;
            return clone(existing);
          },
          deletePriceRecord: (id) => {
            priceRecords = priceRecords.filter((r) => r.id !== id);
            return true;
          },

          // Purchase History
          listPurchases: () => clone(purchaseHistory),
          recordCompletedPurchase: ({ sourceListId, tripName, shopName, purchaseDate, items }) => {
            const existing = sourceListId
              ? purchaseHistory.find((purchase) => purchase.sourceListId === sourceListId)
              : null;
            if (existing) return clone(existing);
            const purchase = {
              id: uid("pur"),
              customerId: CUSTOMER.id,
              sourceListId,
              tripName: tripName.trim(),
              shopName: (shopName || "").trim(),
              purchaseDate: purchaseDate || todayISO(),
              items: clone(items)
            };
            purchaseHistory.unshift(purchase);
            return clone(purchase);
          },
          reusePurchaseAsList: (purchaseId) => {
            const pur = purchaseHistory.find((p) => p.id === purchaseId);
            if (!pur) return null;
            const list = {
              id: uid("list"),
              customerId: CUSTOMER.id,
              name: `${pur.tripName} (Reused)`,
              status: "Draft",
              createdDate: todayISO(),
              notes: `Reused from purchase on ${pur.purchaseDate}`,
              items: pur.items.map((it) => {
                const prod = products.find((p) => p.id === it.productId);
                const estUnit = it.quantity > 0 ? Math.round(it.actualPaidPaise / it.quantity) : 0;
                return {
                  id: uid("li"),
                  productId: it.productId || null,
                  productName: it.productName,
                  categoryId: prod?.categoryId || null,
                  quantity: it.quantity,
                  unit: it.unit,
                  estimatedUnitPaise: estUnit,
                  actualPaidPaise: 0,
                  purchased: false
                };
              })
            };
            shoppingLists.unshift(list);
            return clone(list);
          }
        };
      })();

      /* =========================================================================
       * 2. BUSINESS RULES & FORMATTERS
       * ========================================================================= */

// No module API contracts exist yet; this explicit facade keeps demo mode isolated.
window.NammaListDataProvider = window.NammaListDemoProvider;
