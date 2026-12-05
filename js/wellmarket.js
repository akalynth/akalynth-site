/* Wellmarket uses the account session and CSRF-aware request supplied by the portal. */
window.createWellmarket = function createWellmarket(request, selectedCharacter, actionBlocked, updateGold) {
  "use strict";
  const el = (id) => document.getElementById("wellmarket-" + id);
  const panel = document.getElementById("wellmarket");
  const board = el("board");
  const dialog = el("confirm");
  const form = el("list");
  let market = null;
  let revision = 0;
  let page = 1;
  let displayedCharacterId;
  let pending = null;
  let review = null;

  function status(message) { el("status").textContent = message; }
  function text(value) { return typeof value === "string" && value.length > 0; }
  function whole(value) { return Number.isSafeInteger(value) && value >= 0; }
  function price(value) { return whole(value) && value > 0; }
  function validDate(value) { return whole(value) && Number.isFinite(new Date(value).getTime()); }
  function rows(array, check) { return Array.isArray(array) && array.every((v) => v && check(v)); }
  function listing(v) {
    return text(v.listing_id) && text(v.item_type) && text(v.seller_name) &&
      price(v.price_gold) && validDate(v.expires_at_ms) && typeof v.yours === "boolean";
  }
  function validMarket(data, id) {
    return data && data.ok === true && data.character_id === id && data.page === page &&
      typeof data.has_more === "boolean" && whole(data.gold_supply) &&
      whole(data.balance_gold) && rows(data.listings, listing) &&
      rows(data.own_listings, (v) => listing(v) && v.yours && text(v.item_id)) &&
      rows(data.pack, (v) => text(v.item_id) && text(v.item_type)) &&
      rows(data.stock, (v) => text(v.item_type) && price(v.units_for_sale) && price(v.lowest_ask_gold)) &&
      rows(data.recent_sales, (v) => text(v.item_type) && price(v.price_gold) && validDate(v.sold_at_ms));
  }
  function label(type) { return type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()); }
  function gold(n) { return n.toLocaleString("en-US") + " gold"; }
  function node(tag, value) {
    const n = document.createElement(tag);
    if (value !== undefined) n.textContent = value;
    return n;
  }
  function fillTable(container, heads, data, empty) {
    if (!data.length) { container.textContent = empty; return; }
    const table = node("table");
    const header = table.createTHead().insertRow();
    heads.forEach((value) => { const th = node("th", value); th.scope = "col"; header.append(th); });
    const body = table.createTBody();
    for (const fields of data) {
      const row = body.insertRow();
      fields.forEach((value) => { row.insertCell().textContent = value; });
    }
    container.replaceChildren(table);
  }
  function fillListings(container, offers, own) {
    container.replaceChildren();
    if (!offers.length) {
      container.textContent = own ? "You have no active listings." : "No offers from other players.";
      return;
    }
    for (const offer of offers) {
      const row = node("div");
      row.className = "wellmarket-row";
      const item = node("div");
      const details = node("span", (own ? "" : offer.seller_name + " · ") + gold(offer.price_gold));
      details.className = "small";
      item.append(node("strong", label(offer.item_type)), details);
      const button = node("button", own ? "Cancel listing" : "Buy");
      button.type = "button";
      button.className = "btn " + (own ? "btn-ghost" : "btn-gold");
      button.setAttribute(own ? "data-wellmarket-cancel" : "data-wellmarket-buy", offer.listing_id);
      button.disabled = !!actionBlocked() || (!own && offer.price_gold > market.balance_gold);
      row.append(item, button);
      container.append(row);
    }
  }
  function render() {
    const pack = market.pack;
    const selectedItem = el("item").value;
    el("item").replaceChildren(...pack.map((item) => new Option(label(item.item_type), item.item_id)));
    if (pack.some((v) => v.item_id === selectedItem)) el("item").value = selectedItem;
    form.hidden = !pack.length;
    form.querySelector("button").disabled = !!actionBlocked();
    el("pack-empty").hidden = !!pack.length;
    fillListings(el("listings"), market.listings.filter((v) => !v.yours), false);
    el("pages").hidden = market.page === 1 && !market.has_more;
    el("prev").disabled = market.page === 1;
    el("next").disabled = !market.has_more;
    el("page").textContent = "Page " + market.page;
    fillListings(el("own"), market.own_listings, true);
    fillTable(el("stock"), ["Item", "Units for sale", "Lowest ask"],
      market.stock.map((v) => [label(v.item_type), v.units_for_sale, gold(v.lowest_ask_gold)]),
      "No items currently offered.");
    fillTable(el("sales"), ["Item", "Sold for", "Time"],
      market.recent_sales.map((v) => [label(v.item_type), gold(v.price_gold), new Date(v.sold_at_ms).toLocaleString()]),
      "No completed sales recorded.");
    el("gold").textContent = gold(market.gold_supply);
    updateGold(market.balance_gold);
    board.hidden = false;
  }
  async function refresh(message) {
    const seq = ++revision;
    const character = selectedCharacter();
    market = null;
    review = null;
    if (dialog.open) dialog.close();
    board.hidden = true;
    el("refresh").hidden = !character;
    if (!character) { status("Sign in and select a character to open Wellmarket."); return; }
    status("Refreshing Wellmarket…");
    try {
      const data = await request("/v1/wellmarket?character_id=" + encodeURIComponent(character.character_id) + "&page=" + page);
      if (seq !== revision || selectedCharacter()?.character_id !== character.character_id) return;
      if (!validMarket(data, character.character_id)) throw new Error("Invalid market response");
      market = data;
      render();
      status(message || actionBlocked() || "Market refreshed for " + character.name + ".");
    } catch (error) {
      if (seq !== revision) return;
      const reason = error.status === 401 ? "Sign in again to open Wellmarket." : "Could not load market data. Refresh to try again.";
      status(message ? message + " " + reason : reason);
    }
  }
  function startReview(action, item, amount) {
    const character = selectedCharacter();
    if (!character || !market || market.character_id !== character.character_id || pending || actionBlocked()) return;
    const id = action === "list" ? item.item_id : item.listing_id;
    review = {action, id, amount, characterId: character.character_id};
    el("confirm-title").textContent = {buy: "Review purchase", list: "Review listing", cancel: "Remove listing?"}[action];
    el("confirm-character").textContent = character.name;
    el("confirm-item").textContent = label(item.item_type);
    el("confirm-price").textContent = gold(amount);
    el("confirm-wallet-row").hidden = action !== "buy";
    if (action === "buy") el("confirm-wallet").textContent = gold(market.balance_gold - amount);
    el("confirm-submit").textContent = {buy: "Confirm purchase", list: "Confirm listing", cancel: "Remove listing"}[action];
    dialog.showModal();
  }
  panel.addEventListener("click", (event) => {
    const button = event.target.closest("[data-wellmarket-buy],[data-wellmarket-cancel]");
    if (!button || !market) return;
    const own = button.hasAttribute("data-wellmarket-cancel");
    const id = button.getAttribute(own ? "data-wellmarket-cancel" : "data-wellmarket-buy");
    const offer = (own ? market.own_listings : market.listings).find((v) => v.listing_id === id);
    if (offer) startReview(own ? "cancel" : "buy", offer, offer.price_gold);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const item = market?.pack.find((v) => v.item_id === el("item").value);
    const amount = el("price").valueAsNumber;
    if (item && price(amount) && form.reportValidity()) startReview("list", item, amount);
  });
  el("confirm-submit").addEventListener("click", async () => {
    const target = review;
    if (pending || !target || target.characterId !== selectedCharacter()?.character_id || actionBlocked()) return;
    pending = target;
    review = null;
    dialog.close();
    board.hidden = true;
    el("refresh").disabled = true;
    status("Submitting to Wellmarket…");
    const body = {character_id: target.characterId};
    if (target.action === "list") { body.item_id = target.id; body.price_gold = target.amount; }
    else body.listing_id = target.id;
    let message;
    try {
      const result = await request("/v1/wellmarket/" + target.action, {method: "POST", body});
      if (!result || result.ok !== true || !text(result.receipt_hash) || !text(result.listing_id)) throw new Error("Invalid receipt");
      message = {buy: "Purchase accepted.", list: "Item listed.", cancel: "Listing removed."}[target.action];
    } catch (err) {
      const code = err.body?.error;
      const rejected = err.status >= 400 && err.status < 500;
      if (code === "insufficient_gold") message = "You do not have enough gold for this purchase.";
      else if (rejected) message = "The market declined this change. Check the refreshed listings.";
      else message = "Trade outcome unknown. Check your pack, wallet and listings before trying again.";
    } finally {
      if (pending === target) {
        pending = null;
        el("refresh").disabled = false;
        if (target.characterId === selectedCharacter()?.character_id) {
          page = 1;
          await refresh(message);
        }
      }
    }
  });
  el("next").addEventListener("click", () => { if (market?.has_more) { page++; refresh(); } });
  el("prev").addEventListener("click", () => { if (market && page > 1) { page--; refresh(); } });
  el("refresh").addEventListener("click", () => { if (!pending) refresh(); });
  document.getElementById("wellmarket-tab").addEventListener("click", () => {
    if (!pending && !dialog.open && selectedCharacter()) refresh();
  });
  return function syncCharacter() {
    const id = selectedCharacter()?.character_id || "";
    if (id === displayedCharacterId) return;
    displayedCharacterId = id;
    page = 1;
    pending = null;
    el("refresh").disabled = false;
    form.reset();
    for (const field of ["item", "listings", "own", "stock", "sales", "gold", "page",
      "confirm-character", "confirm-item", "confirm-price", "confirm-wallet"]) {
      el(field).replaceChildren();
    }
    refresh();
  };
};
