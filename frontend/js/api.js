window.NammaListAPI = (() => {
  const endpoint = "/api/v1/shopping-lists";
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

  return {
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
    }
  };
})();
