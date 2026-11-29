/* Cart, drawer, size picker, zoom, menu, contact form. No dependencies.
   Cart lines live in localStorage under KEY: {id, slug, title, image, kind, variant, price, qty}.
   kind "original" = unique canvas, qty fixed at 1. kind "print" = variant is the size in cm.
   There is no payment: "Per E-Mail bestellen" opens the visitor's mail app with the whole cart written out. */
(function () {
  "use strict";
  var KEY = "lvs-cart-v1";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var euro = function (n) { return n.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " €"; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function save(items) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} }
  var items = load();
  var BASE = (function () { var c = document.querySelector("[data-checkout]"); return c ? c.getAttribute("data-base") || "" : ""; })();

  function count() { return items.reduce(function (n, i) { return n + i.qty; }, 0); }
  function subtotal() { return items.reduce(function (n, i) { return n + i.qty * i.price; }, 0); }

  // ---------------------------------------------------------------- order email
  function orderMailto() {
    var btn = $("[data-checkout]"); if (!btn) return "";
    var site = btn.getAttribute("data-site");
    var lines = items.map(function (i, k) {
      var what = i.kind === "original"
        ? "Bild auf Leinwand „" + i.title + "“, " + i.variant + ", Unikat"
        : "Druck „" + i.title + "“, " + i.variant + " × " + i.variant + " cm, " + i.qty + " Stück";
      return (k + 1) + ". " + what + ", " + euro(i.price * i.qty) + "\n   " + site + "/werk/" + i.slug + "/";
    });
    var subject = items.length === 1
      ? "Bestellung: " + (items[0].kind === "original" ? "„" + items[0].title + "“, Bild auf Leinwand" : "Druck „" + items[0].title + "“, " + items[0].variant + " × " + items[0].variant + " cm")
      : "Bestellung: " + count() + " Werke";
    var body = "Hallo Laetitia,\n\nich möchte gern bestellen:\n\n" + lines.join("\n\n") +
      "\n\nZwischensumme: " + euro(subtotal()) + " (zzgl. Versand)\n\nMein Name:\nLieferadresse:\n\nViele Grüße\n";
    return "mailto:" + btn.getAttribute("data-to") + "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body.replace(/\n/g, "\r\n"));
  }

  function render() {
    var n = count();
    $$("[data-cart-count]").forEach(function (el) { el.textContent = n; el.classList.toggle("has-items", n > 0); });
    var list = $("[data-cart-items]"), foot = $("[data-cart-foot]");
    if (!list) return;
    if (!items.length) {
      list.innerHTML = '<div class="empty"><p>Noch nichts im Korb.</p><a class="btn" href="' + BASE + '/skizzen/"><span>Skizzen ansehen</span></a></div>';
      foot.hidden = true;
    } else {
      foot.hidden = false;
      list.innerHTML = items.map(function (i) {
        var desc = i.kind === "original" ? "Bild auf Leinwand · " + esc(i.variant) : "Druck · " + i.variant + " × " + i.variant + " cm";
        var qty = i.kind === "original"
          ? '<p>Unikat</p>'
          : '<div class="qty"><button type="button" data-dec="' + esc(i.id) + '" aria-label="Weniger">−</button><span>' + i.qty + '</span><button type="button" data-inc="' + esc(i.id) + '" aria-label="Mehr">+</button></div>';
        return '<div class="line"><a class="line-img" href="' + BASE + '/werk/' + esc(i.slug) + '/"><img src="' + BASE + '/img/' + esc(i.image) + '-640.webp" alt=""></a>' +
          '<div><h3>' + esc(i.title) + '</h3><p>' + desc + '</p>' + qty + '<button type="button" class="remove" data-remove="' + esc(i.id) + '">Entfernen</button></div>' +
          '<div class="line-price">' + euro(i.price * i.qty) + '</div></div>';
      }).join("");
      $("[data-cart-subtotal]").textContent = euro(subtotal());
      $("[data-checkout]").setAttribute("href", orderMailto());
    }
    syncAddButtons();
  }

  function syncAddButtons() {
    $$("[data-add]").forEach(function (b) {
      var d = JSON.parse(b.getAttribute("data-add"));
      if (d.kind !== "original") return;
      var inCart = items.some(function (i) { return i.id === "original:" + d.slug; });
      b.disabled = inCart;
      b.innerHTML = "<span>" + (inCart ? "Im Warenkorb" : "In den Warenkorb") + "</span>";
    });
  }

  function bump() {
    $$("[data-cart-count]").forEach(function (el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); });
  }

  function add(d) {
    var id = d.kind === "original" ? "original:" + d.slug : "print:" + d.slug + ":" + d.variant;
    var found = items.filter(function (i) { return i.id === id; })[0];
    if (found) { if (d.kind !== "original") found.qty += 1; }
    else items.push({ id: id, slug: d.slug, title: d.title, image: d.image, kind: d.kind, variant: d.variant, price: d.price, qty: 1 });
    save(items); render(); bump(); openDrawer();
  }

  // ---------------------------------------------------------------- drawer
  var drawer = $("[data-drawer]"), backdrop = $(".drawer-backdrop"), lastFocus;
  // modal: everything behind the drawer is inert while it is open
  function setInert(on) { $$("body > header, body > main, body > footer, .skip").forEach(function (el) { el.inert = on; }); }
  function openDrawer() {
    lastFocus = document.activeElement;
    setInert(true);
    backdrop.hidden = false;
    requestAnimationFrame(function () { backdrop.classList.add("open"); drawer.classList.add("open"); });
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    setTimeout(function () { var c = $(".drawer [data-cart-close]"); c && c.focus(); }, 50);
  }
  function closeDrawer() {
    drawer.classList.remove("open"); backdrop.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    setInert(false);
    document.body.classList.remove("no-scroll");
    setTimeout(function () { backdrop.hidden = true; }, 300);
    lastFocus && lastFocus.focus && lastFocus.focus();
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("button, a"); if (!t) return;
    if (t.hasAttribute("data-cart-open")) return openDrawer();
    if (t.hasAttribute("data-cart-close")) return closeDrawer();
    if (t.hasAttribute("data-add")) {
      var d = JSON.parse(t.getAttribute("data-add"));
      if (d.kind === "print") {
        var sel = $('input[name="size"]:checked');
        d.variant = Number(sel.value); d.price = Number(sel.getAttribute("data-price"));
      }
      return add(d);
    }
    var id;
    if ((id = t.getAttribute("data-inc"))) { items.forEach(function (i) { if (i.id === id) i.qty += 1; }); save(items); return render(); }
    if ((id = t.getAttribute("data-dec"))) { items.forEach(function (i) { if (i.id === id) i.qty -= 1; }); items = items.filter(function (i) { return i.qty > 0; }); save(items); return render(); }
    if ((id = t.getAttribute("data-remove"))) { items = items.filter(function (i) { return i.id !== id; }); save(items); return render(); }
    // data-checkout is a real mailto: link (href set in render), so the browser opens the mail app itself
  });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && drawer && drawer.classList.contains("open")) closeDrawer(); });

  // ---------------------------------------------------------------- size picker
  $$('input[name="size"]').forEach(function (r) {
    r.addEventListener("change", function () {
      var price = $("[data-price-label]"); if (price) price.textContent = euro(Number(r.getAttribute("data-price")));
      var label = $("[data-size-label]"); if (label) label.textContent = r.value + " × " + r.value;
    });
  });

  // ---------------------------------------------------------------- mobile menu
  var menu = $("[data-menu]"), nav = $("#nav");
  if (menu && nav) {
    menu.addEventListener("click", function () {
      var open = !nav.classList.contains("open");
      nav.classList.toggle("open", open);
      menu.setAttribute("aria-expanded", String(open));
      menu.textContent = open ? "Schließen" : "Menü";
      document.body.classList.toggle("menu-open", open);
      document.body.classList.toggle("no-scroll", open);
    });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && nav.classList.contains("open")) menu.click(); });
  }

  // ---------------------------------------------------------------- zoom
  var zoomBtn = $("[data-zoom]"), dlg = $("[data-zoom-dialog]");
  if (zoomBtn && dlg && dlg.showModal) {
    zoomBtn.addEventListener("click", function () { $("img", dlg).src = zoomBtn.getAttribute("data-zoom"); dlg.showModal(); });
    dlg.addEventListener("click", function (ev) { if (ev.target === dlg || ev.target.hasAttribute("data-zoom-close")) dlg.close(); });
  }

  // ---------------------------------------------------------------- contact form -> mail app, prefilled
  var form = $("[data-contact-form]");
  if (form) {
    var q = new URLSearchParams(location.search).get("betreff");
    if (q) $("[data-subject]", form).value = q;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = new FormData(form);
      var body = "Hallo Laetitia,\r\n\r\n" + f.get("message") + "\r\n\r\nViele Grüße\r\n" + f.get("name") + "\r\n" + f.get("email");
      location.href = "mailto:" + form.getAttribute("data-to") +
        "?subject=" + encodeURIComponent(f.get("subject") || "Nachricht über laetitiart") +
        "&body=" + encodeURIComponent(body);
    });
  }

  // ---------------------------------------------------------------- header on scroll
  var header = $(".site-header");
  var onScroll = function () { header.classList.toggle("scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  window.addEventListener("storage", function (ev) { if (ev.key === KEY) { items = load(); render(); } });
  render();
})();
