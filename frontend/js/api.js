window.NammaListAPI = (() => {
  const endpoint = "/api/v1/shopping-lists";
  const purchasesEndpoint = "/api/v1/purchases";
  const categoriesEndpoint = "/api/v1/categories";
  const productsEndpoint = "/api/v1/products";
  const pricesEndpoint = "/api/v1/price-records";
  const statuses = {
    draft: "Draft",
    active: "Active",
    completed: "Completed"
  };

  async function request(path = "", options = {}) {
    const response = await fetch(`${endpoint}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options
    });
    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        message = body.error?.message || message;
      } catch {
        // Keep the HTTP status message when the response has no JSON body.
      }
      throw new Error(message);
    }
    if (response.status === 204) return null;
    return response.json();
  }

  function toShoppingList(record) {
    return {
      id: record.id,
      customerId: record.customer_id,
      name: record.name,
      status: statuses[record.status],
      createdDate: record.created_at.slice(0, 10),
      notes: record.notes,
      items: record.items.map((item) => ({
        id: item.id,
        productId: item.product_id,
        productName: item.product_name,
        categoryId: item.category_id,
        quantity: item.quantity,
        actualQuantity: item.actual_quantity,
        unit: item.unit,
        estimatedUnitPaise: item.estimated_unit_price_paise,
        actualPaidPaise: item.actual_paid_paise,
        purchased: item.purchased
      }))
    };
  }

  function mapPurchase(record) {
    return {
      id: record.id,
      customerId: record.customer_id,
      sourceListId: record.source_list_id,
      tripName: record.trip_name,
      shopName: record.shop_name,
      purchaseDate: record.purchase_date,
      totalPaidPaise: record.total_paid_paise,
      items: record.items.map((item) => ({
        productId: item.product_id,
        productName: item.product_name,
        categoryName: item.category_name,
        quantity: item.quantity,
        actualQuantity: item.actual_quantity,
        unit: item.unit,
        actualPaidPaise: item.actual_paid_paise
      }))
    };
  }

  function mapCategory(record) {
    return { id: record.id, customerId: record.customer_id, name: record.name,
      status: record.status === "active" ? "Active" : "Archived",
      createdDate: record.created_at.slice(0, 10) };
  }

  function mapProduct(record) {
    return { id: record.id, customerId: record.customer_id, name: record.name,
      categoryId: record.category_id, defaultUnit: record.default_unit,
      status: record.status === "active" ? "Active" : "Archived",
      createdDate: record.created_at.slice(0, 10) };
  }

  function mapPriceRecord(record) {
    return { id: record.id, customerId: record.customer_id, productId: record.product_id,
      productName: record.product_name, quantity: record.quantity, unit: record.unit,
      pricePaise: record.price_paise, source: record.source, shopName: record.shop_name,
      recordedDate: record.recorded_date };
  }

  async function entityRequest(base, path = "", options = {}) {
    const response = await fetch(`${base}${path}`, {
      headers: { "Content-Type": "application/json" }, ...options
    });
    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      try { const body = await response.json(); message = body.error?.message || message; } catch { /* Keep status message. */ }
      throw new Error(message);
    }
    if (response.status === 204) return null;
    return response.json();
  }

  async function authRequest(path, options = {}) {
    const response = await fetch(`/api/v1/auth${path}`, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      ...options
    });
    if (response.status === 204) return null;
    let body = null;
    try { body = await response.json(); } catch { /* Response can have no body. */ }
    if (response.status === 401 && path === "/me") return null;
    if (!response.ok) {
      const details = body?.error?.details?.map((item) => item.message).filter(Boolean).join("; ");
      const message = body?.error?.message;
      throw new Error(details || message || `Request failed (${response.status})`);
    }
    return body?.data;
  }

  function statusToApi(status) { return typeof status === "string" ? status.toLowerCase() : status; }

  async function purchaseRequest(path = "", options = {}) {
    const response = await fetch(`${purchasesEndpoint}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options
    });
    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        message = body.error?.message || message;
      } catch {
        // Keep the HTTP status message when the response has no JSON body.
      }
      throw new Error(message);
    }
    return response.json();
  }

  function toApiChanges(changes) {
    const result = { ...changes };
    if (Object.hasOwn(result, "status")) {
      const apiStatus = result.status.toLowerCase();
      if (!Object.hasOwn(statuses, apiStatus)) {
        throw new Error(`Unsupported shopping-list status: ${result.status}`);
      }
      result.status = apiStatus;
    }
    return result;
  }

  function toApiItemChanges(changes) {
    const keyMap = {
      productId: "product_id",
      productName: "product_name",
      categoryId: "category_id",
      quantity: "quantity",
      actualQuantity: "actual_quantity",
      unit: "unit",
      estimatedUnitPaise: "estimated_unit_price_paise",
      actualPaidPaise: "actual_paid_paise",
      purchased: "purchased"
    };
    return Object.fromEntries(
      Object.entries(changes)
        .filter(([key]) => Object.hasOwn(keyMap, key))
        .map(([key, value]) => [keyMap[key], value])
    );
  }

  return {
    async getMe() { return authRequest("/me"); },
    async changePassword({ currentPassword, newPassword, confirmPassword }) {
      await authRequest("/me/password", { method: "PUT", body: JSON.stringify({ current_password: currentPassword, new_password: newPassword, confirm_password: confirmPassword }) });
    },
    async updatePreferredLanguage(language) {
      return authRequest("/me/language", { method: "PATCH", body: JSON.stringify({ preferred_language: language }) });
    },
    async exportMyData(format = "json") {
      const response = await fetch(`/api/v1/auth/me/export?format=${encodeURIComponent(format)}`, { credentials: "same-origin" });
      if (!response.ok) {
        let message = `Request failed (${response.status})`;
        try { const body = await response.json(); message = body.error?.message || message; } catch { /* Keep status message. */ }
        throw new Error(message);
      }
      return response.blob();
    },
    async deleteAccount(password) {
      await authRequest("/me", { method: "DELETE", body: JSON.stringify({ password }) });
    },
    async register({ username, password, confirmPassword, age }) {
      return authRequest("/register", { method: "POST", body: JSON.stringify({ username, password, confirm_password: confirmPassword, age: Number(age) }) });
    },
    async login({ username, password }) {
      return authRequest("/login", { method: "POST", body: JSON.stringify({ username, password }) });
    },
    async logout() { await authRequest("/logout", { method: "POST" }); },

    async listShoppingLists() {
      const response = await request();
      return response.data.map(toShoppingList);
    },

    async getShoppingList(id) {
      const response = await request(`/${encodeURIComponent(id)}`);
      return toShoppingList(response.data);
    },

    async createShoppingList({ name, notes }) {
      const response = await request("", {
        method: "POST",
        body: JSON.stringify({ name, notes, status: "draft" })
      });
      return toShoppingList(response.data);
    },

    async updateShoppingList(id, changes) {
      const response = await request(`/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(toApiChanges(changes))
      });
      return toShoppingList(response.data);
    },

    async deleteShoppingList(id) {
      await request(`/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    async addListItem(listId, { productId = null, productName, categoryId = null, quantity, unit, estimatedUnitPaise = 0 }) {
      const response = await request(`/${encodeURIComponent(listId)}/items`, {
        method: "POST",
        body: JSON.stringify({
          product_id: productId,
          product_name: productName,
          category_id: categoryId,
          quantity,
          unit,
          estimated_unit_price_paise: estimatedUnitPaise
        })
      });
      return toShoppingList(response.data);
    },

    async updateListItem(listId, itemId, changes) {
      const response = await request(`/${encodeURIComponent(listId)}/items/${encodeURIComponent(itemId)}`, {
        method: "PATCH",
        body: JSON.stringify(toApiItemChanges(changes))
      });
      return toShoppingList(response.data);
    },

    async removeListItem(listId, itemId) {
      const response = await request(`/${encodeURIComponent(listId)}/items/${encodeURIComponent(itemId)}`, {
        method: "DELETE"
      });
      return toShoppingList(response.data);
    },

    async recordPurchase({ sourceListId, shopName = "", purchaseDate }) {
      const response = await purchaseRequest("", {
        method: "POST",
        body: JSON.stringify({
          source_list_id: sourceListId,
          shop_name: shopName,
          purchase_date: purchaseDate
        })
      });
      return mapPurchase(response.data);
    },

    async listPurchases() {
      const response = await purchaseRequest("?limit=100&offset=0");
      return response.data.map(mapPurchase);
    },

    async getPurchase(id) {
      const response = await purchaseRequest(`/${encodeURIComponent(id)}`);
      return mapPurchase(response.data);
    },

    async listCategories() {
      const response = await entityRequest(categoriesEndpoint, "?limit=100&offset=0");
      return response.data.map(mapCategory);
    },
    async createCategory(name) {
      const response = await entityRequest(categoriesEndpoint, "", { method: "POST", body: JSON.stringify({ name }) });
      return mapCategory(response.data);
    },
    async updateCategory(id, changes) {
      const payload = { ...changes };
      if (payload.status) payload.status = statusToApi(payload.status);
      const response = await entityRequest(categoriesEndpoint, `/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
      return mapCategory(response.data);
    },
    async deleteCategory(id, reassignTo = null) {
      const query = reassignTo ? `?reassign_to=${encodeURIComponent(reassignTo)}` : "";
      await entityRequest(categoriesEndpoint, `/${encodeURIComponent(id)}${query}`, { method: "DELETE" });
    },

    async listProducts() {
      const response = await entityRequest(productsEndpoint, "?limit=100&offset=0");
      return response.data.map(mapProduct);
    },
    async createProduct({ name, categoryId, defaultUnit }) {
      const response = await entityRequest(productsEndpoint, "", { method: "POST", body: JSON.stringify({ name, category_id: categoryId, default_unit: defaultUnit }) });
      return mapProduct(response.data);
    },
    async updateProduct(id, changes) {
      const keyMap = { name: "name", categoryId: "category_id", defaultUnit: "default_unit", status: "status" };
      const payload = Object.fromEntries(Object.entries(changes).map(([key, value]) => [keyMap[key] || key, key === "status" ? statusToApi(value) : value]));
      const response = await entityRequest(productsEndpoint, `/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
      return mapProduct(response.data);
    },
    async deleteProduct(id) {
      await entityRequest(productsEndpoint, `/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    async listPriceRecords() {
      const response = await entityRequest(pricesEndpoint, "?limit=100&offset=0");
      return response.data.map(mapPriceRecord);
    },
    async createPriceRecord(payload) {
      const body = { product_id: payload.productId, product_name: payload.productName, quantity: payload.quantity, unit: payload.unit, price_paise: payload.pricePaise, source: payload.source, shop_name: payload.shopName, recorded_date: payload.recordedDate };
      const response = await entityRequest(pricesEndpoint, "", { method: "POST", body: JSON.stringify(body) });
      return mapPriceRecord(response.data);
    },
    async updatePriceRecord(id, changes) {
      const keyMap = { productId: "product_id", productName: "product_name", quantity: "quantity", unit: "unit", pricePaise: "price_paise", source: "source", shopName: "shop_name", recordedDate: "recorded_date" };
      const payload = Object.fromEntries(Object.entries(changes).map(([key, value]) => [keyMap[key] || key, value]));
      const response = await entityRequest(pricesEndpoint, `/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
      return mapPriceRecord(response.data);
    },
    async deletePriceRecord(id) {
      await entityRequest(pricesEndpoint, `/${encodeURIComponent(id)}`, { method: "DELETE" });
    }
  };
})();
