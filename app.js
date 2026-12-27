/* ============================================================
   حورس — منطق المتجر (سلة + صفحات + إرسال الأوردر)
   ============================================================ */
(function () {
  "use strict";
  var S = window.HORUS;
  var KEY = "horus_cart_v1";

  /* ---------- أدوات ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function money(n) { return Number(n).toLocaleString("en-US") + " " + S.currency; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function find(id) { for (var i = 0; i < S.products.length; i++) if (S.products[i].id === id) return S.products[i]; return null; }
  function waLink(text) {
    if (!S.whatsapp) return "";
    return "https://wa.me/" + S.whatsapp + "?text=" + encodeURIComponent(text);
  }

  /* ---------- السلة ---------- */
  function readCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (l) { return l && find(l.id) && l.qty > 0; }).map(function (l) {
        return { id: l.id, size: String(l.size || ""), qty: Math.max(1, Math.min(20, parseInt(l.qty, 10) || 1)) };
      });
    } catch (e) { return []; }
  }
  function writeCart(lines) {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) {}
    paintCount();
  }
  function addLine(id, size, qty) {
    var lines = readCart(), hit = null;
    for (var i = 0; i < lines.length; i++) if (lines[i].id === id && lines[i].size === size) hit = lines[i];
    if (hit) hit.qty = Math.min(20, hit.qty + qty);
    else lines.push({ id: id, size: size, qty: qty });
    writeCart(lines);
  }
  function setQty(id, size, qty) {
    var lines = readCart().map(function (l) {
      if (l.id === id && l.size === size) l.qty = Math.max(0, Math.min(20, qty));
      return l;
    }).filter(function (l) { return l.qty > 0; });
    writeCart(lines);
  }
  function removeLine(id, size) {
    writeCart(readCart().filter(function (l) { return !(l.id === id && l.size === size); }));
  }
  function cartCount() { return readCart().reduce(function (a, l) { return a + l.qty; }, 0); }
  function totals() {
    var lines = readCart();
    var sub = lines.reduce(function (a, l) { var p = find(l.id); return a + (p ? p.price * l.qty : 0); }, 0);
    var ship = lines.length === 0 ? 0 : (sub >= S.shipping.freeOver ? 0 : S.shipping.flat);
    return { lines: lines, sub: sub, ship: ship, total: sub + ship };
  }
  function paintCount() {
    var n = cartCount();
    $$("[data-cart-count]").forEach(function (el) {
      el.textContent = n;
      if (n > 0) el.removeAttribute("hidden"); else el.setAttribute("hidden", "");
    });
  }

  /* ---------- توست ---------- */
  var toastTimer;
  function toast(msg) {
    var el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast"; el.className = "toast"; el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg><span></span>';
      document.body.appendChild(el);
    }
    $("span", el).textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  /* ---------- كارت منتج ---------- */
  function card(p) {
    return '<article class="card">' +
      '<a class="card-media" href="product.html?id=' + encodeURIComponent(p.id) + '" aria-label="' + esc(p.name) + '">' +
        (p.badge ? '<span class="tag' + (p.badge === "جديد" ? " tag--gold" : "") + '">' + esc(p.badge) + '</span>' : "") +
        '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" width="800" height="1000">' +
      '</a>' +
      '<div class="card-body">' +
        '<h3 class="card-name"><a href="product.html?id=' + encodeURIComponent(p.id) + '">' + esc(p.name) + '</a></h3>' +
        '<p class="card-sub">' + esc(p.sub) + '</p>' +
        '<div class="card-foot"><span class="price">' + money(p.price) +
          (p.compareAt ? '<s>' + money(p.compareAt) + '</s>' : "") + '</span>' +
          '<a class="btn btn--ghost btn--sm" href="product.html?id=' + encodeURIComponent(p.id) + '">اختار</a>' +
        '</div>' +
      '</div></article>';
  }
  function paintGrids() {
    $$("[data-products]").forEach(function (el) {
      var limit = parseInt(el.getAttribute("data-limit"), 10) || S.products.length;
      el.innerHTML = S.products.slice(0, limit).map(card).join("");
    });
  }

  /* ---------- صفحة المنتج ---------- */
  function initProduct() {
    var host = $("#pdp");
    if (!host) return;
    var id = new URLSearchParams(location.search).get("id");
    var p = find(id) || S.products[0];
    document.title = p.name + " — " + S.name;
    var size = "";
    var qty = 1;

    host.innerHTML =
      '<div class="pdp-media"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" width="800" height="1000"></div>' +
      '<div class="pdp-info">' +
        '<span class="eyebrow">حورس</span>' +
        '<h1>' + esc(p.name) + '</h1>' +
        '<p class="pdp-sub">' + esc(p.sub) + '</p>' +
        '<div class="pdp-price"><span class="price">' + money(p.price) + '</span>' +
          (p.compareAt ? '<s style="color:var(--muted);font-size:14px">' + money(p.compareAt) + '</s>' : "") +
          '<small style="color:var(--muted);font-size:12.5px">شامل الضريبة</small></div>' +
        '<p class="pdp-desc">' + esc(p.desc) + '</p>' +
        '<div class="opt-label"><span>المقاس</span><a href="#details">دليل المقاسات</a></div>' +
        '<div class="sizes" role="group" aria-label="اختيار المقاس">' +
          S.sizes.map(function (s) { return '<button type="button" class="size" data-size="' + s + '" aria-pressed="false">' + s + '</button>'; }).join("") +
        '</div>' +
        '<p class="err" id="size-err">اختار المقاس الأول.</p>' +
        '<div class="buy-row">' +
          '<div class="qty"><button type="button" data-step="-1" aria-label="تقليل الكمية">−</button>' +
          '<output id="qty-out" aria-live="polite">1</output>' +
          '<button type="button" data-step="1" aria-label="زيادة الكمية">+</button></div>' +
          '<button type="button" class="btn btn--block" id="add">ضيف للسلة</button>' +
        '</div>' +
        '<ul class="pdp-points">' +
          '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg> شحن لكل محافظات مصر خلال ٢–٥ أيام</li>' +
          '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg> استبدال خلال ١٤ يوم لو المقاس مش مظبوط</li>' +
          '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg> الدفع عند الاستلام</li>' +
        '</ul>' +
        '<div class="accordion" id="details">' +
          '<details open><summary>التفاصيل</summary><p>' + p.details.map(esc).join(" • ") + '</p></details>' +
          '<details><summary>المقاسات</summary><p>S (صدر ٩٦ سم) • M (١٠٢) • L (١٠٨) • XL (١١٤) • 2XL (١٢٠). لو بين مقاسين خد الأكبر.</p></details>' +
          '<details><summary>الشحن والاستبدال</summary><p>' + esc(S.shipping.note) + ' الاستبدال خلال ١٤ يوم بشرط إن التيشيرت ما اتغسلش.</p></details>' +
        '</div>' +
      '</div>';

    $$(".size", host).forEach(function (b) {
      b.addEventListener("click", function () {
        size = b.getAttribute("data-size");
        $$(".size", host).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        $("#size-err", host).classList.remove("show");
      });
    });
    $$("[data-step]", host).forEach(function (b) {
      b.addEventListener("click", function () {
        qty = Math.max(1, Math.min(20, qty + parseInt(b.getAttribute("data-step"), 10)));
        $("#qty-out", host).textContent = qty;
      });
    });
    $("#add", host).addEventListener("click", function () {
      if (!size) { $("#size-err", host).classList.add("show"); $$(".sizes", host)[0].focus(); return; }
      addLine(p.id, size, qty);
      toast("اتضاف للسلة — " + p.name + " (" + size + ")");
    });

    var rel = $("#related");
    if (rel) rel.innerHTML = S.products.filter(function (x) { return x.id !== p.id; }).slice(0, 3).map(card).join("");
  }

  /* ---------- السلة ---------- */
  function initCart() {
    var host = $("#cart-body");
    if (!host) return;
    var t = totals();
    if (!t.lines.length) {
      host.innerHTML = '<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>' +
        '<h2>السلة فاضية</h2><p>اختار تيشيرت وابدأ.</p><a class="btn" href="shop.html">اتفرج على المنتجات</a></div>';
      return;
    }
    host.innerHTML =
      '<div class="cart-list">' + t.lines.map(function (l) {
        var p = find(l.id);
        return '<div class="cart-item" data-id="' + esc(l.id) + '" data-size="' + esc(l.size) + '">' +
          '<a href="product.html?id=' + encodeURIComponent(l.id) + '"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy"></a>' +
          '<div>' +
            '<div class="ci-top"><div><div class="ci-name">' + esc(p.name) + '</div>' +
            '<div class="ci-meta">المقاس: ' + esc(l.size) + ' • ' + money(p.price) + '</div></div>' +
            '<div class="price">' + money(p.price * l.qty) + '</div></div>' +
            '<div class="ci-bottom">' +
              '<div class="qty"><button type="button" data-act="dec" aria-label="تقليل">−</button>' +
              '<output>' + l.qty + '</output>' +
              '<button type="button" data-act="inc" aria-label="زيادة">+</button></div>' +
              '<button type="button" class="ci-remove" data-act="del">احذف</button>' +
            '</div>' +
          '</div></div>';
      }).join("") + '</div>' +
      '<aside class="summary"><h2>ملخص الأوردر</h2>' +
        '<div class="sum-line"><span>المجموع الفرعي</span><span>' + money(t.sub) + '</span></div>' +
        '<div class="sum-line"><span>الشحن</span><span>' + (t.ship ? money(t.ship) : "مجانًا") + '</span></div>' +
        '<div class="sum-line sum-line--total"><span>الإجمالي</span><span>' + money(t.total) + '</span></div>' +
        '<a class="btn btn--block" href="checkout.html" style="margin-top:14px">إتمام الأوردر</a>' +
        '<p class="sum-note">' + esc(S.shipping.note) + ' الدفع عند الاستلام.</p>' +
        '<a class="btn btn--ghost btn--block btn--sm" href="shop.html" style="margin-top:8px">كمّل تسوق</a>' +
      '</aside>';

    $$("[data-act]", host).forEach(function (b) {
      b.addEventListener("click", function () {
        var item = b.closest(".cart-item");
        var id = item.getAttribute("data-id"), size = item.getAttribute("data-size");
        var cur = readCart().filter(function (l) { return l.id === id && l.size === size; })[0];
        var act = b.getAttribute("data-act");
        if (act === "del") removeLine(id, size);
        else if (act === "inc") setQty(id, size, (cur ? cur.qty : 1) + 1);
        else setQty(id, size, (cur ? cur.qty : 1) - 1);
        initCart();
        var n = cartCount();
        if (!n) { host.innerHTML = ""; initCart(); }
      });
    });
  }

  /* ---------- إتمام الأوردر ---------- */
  function orderNumber() {
    var d = new Date();
    var s = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    return "HRS-" + s + "-" + Math.floor(1000 + Math.random() * 9000);
  }

  function initCheckout() {
    var host = $("#co-summary");
    if (!host) return;
    var t = totals();
    if (!t.lines.length) { location.replace("cart.html"); return; }

    host.innerHTML = t.lines.map(function (l) {
      var p = find(l.id);
      return '<div class="order-line"><img src="' + esc(p.image) + '" alt="">' +
        '<div class="ol-name">' + esc(p.name) + '<div class="ol-meta">مقاس ' + esc(l.size) + ' × ' + l.qty + '</div></div>' +
        '<div class="ol-price">' + money(p.price * l.qty) + '</div></div>';
    }).join("") +
      '<div class="sum-line" style="margin-top:12px"><span>المجموع الفرعي</span><span>' + money(t.sub) + '</span></div>' +
      '<div class="sum-line"><span>الشحن</span><span>' + (t.ship ? money(t.ship) : "مجانًا") + '</span></div>' +
      '<div class="sum-line sum-line--total"><span>الإجمالي</span><span>' + money(t.total) + '</span></div>' +
      '<p class="sum-note">الدفع عند الاستلام. هنتواصل معاك على رقمك لتأكيد الأوردر قبل الشحن.</p>';

    var summaryText = t.lines.map(function (l) {
      var p = find(l.id);
      return "• " + p.name + " | مقاس " + l.size + " | عدد " + l.qty + " | " + money(p.price * l.qty);
    }).join("\n") + "\nالمجموع: " + money(t.sub) + " + شحن " + (t.ship ? money(t.ship) : "0") + " = " + money(t.total);

    var form = $("#order-form");
    $("#f-summary").value = summaryText;
    $("#f-total").value = String(t.total);
    $("#f-items").value = String(cartCount());

    var errs = {
      name: function (v) { return v.trim().length >= 3 ? "" : "اكتب اسمك بالكامل."; },
      phone: function (v) { return /^01[0125][0-9]{8}$/.test(v.replace(/[\s-]/g, "")) ? "" : "رقم موبايل مصري مش صحيح (مثال: 01012345678)."; },
      gov: function (v) { return v ? "" : "اختار المحافظة."; },
      address: function (v) { return v.trim().length >= 10 ? "" : "اكتب العنوان بالتفصيل (شارع، رقم عمارة، علامة مميزة)."; }
    };
    function check(name) {
      var el = form.elements[name], msg = errs[name](el.value || "");
      var box = $('[data-err="' + name + '"]', form);
      if (box) { box.textContent = msg; box.classList.toggle("show", !!msg); }
      el.setAttribute("aria-invalid", msg ? "true" : "false");
      return !msg;
    }
    Object.keys(errs).forEach(function (n) {
      var el = form.elements[n];
      if (!el) return;
      el.addEventListener("blur", function () { check(n); });
      el.addEventListener("input", function () { if ($('[data-err="' + n + '"]', form).classList.contains("show")) check(n); });
    });

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var ok = Object.keys(errs).every(check);
      if (!ok) { var bad = $('[aria-invalid="true"]', form); if (bad) bad.focus(); return; }

      var btn = $("#submit-btn");
      var no = orderNumber();
      var mode = S.orderMode || "whatsapp";
      if (mode !== "netlify") { btn.disabled = true; btn.textContent = "تم"; done(no, summaryText, false); return; }
      btn.disabled = true; btn.textContent = "جاري الإرسال…";

      var data = new URLSearchParams();
      data.set("form-name", "order");
      data.set("order-number", no);
      data.set("name", form.elements.name.value.trim());
      data.set("phone", form.elements.phone.value.trim());
      data.set("governorate", form.elements.gov.value);
      data.set("address", form.elements.address.value.trim());
      data.set("payment", form.elements.payment.value);
      data.set("notes", form.elements.notes.value.trim());
      data.set("items", $("#f-items").value);
      data.set("total", $("#f-total").value);
      data.set("order-summary", summaryText);

      fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: data.toString() })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return true; })
        .then(function () { done(no, summaryText, true); })
        .catch(function () { done(no, summaryText, false); });
    });

    function done(no, summaryText, sent) {
      var msg = "أوردر حورس رقم " + no + "\n" +
        "الاسم: " + form.elements.name.value.trim() + "\n" +
        "الموبايل: " + form.elements.phone.value.trim() + "\n" +
        "المحافظة: " + form.elements.gov.value + "\n" +
        "العنوان: " + form.elements.address.value.trim() + "\n" +
        (form.elements.notes.value.trim() ? "ملاحظات: " + form.elements.notes.value.trim() + "\n" : "") +
        "\n" + summaryText;
      var wa = waLink(msg);
      var box = $("#done");
      box.innerHTML =
        '<div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>' +
        '<h1>' + (sent ? "وصلنا أوردرك" : "خطوة أخيرة") + '</h1>' +
        '<p>' + (sent
          ? "سجّلنا طلبك وهنتواصل معاك على " + esc(form.elements.phone.value.trim()) + " لتأكيد التفاصيل قبل الشحن."
          : "أوردرك جاهز. دوس «ابعت على واتساب» عشان يوصلنا على طول ونتأكد معاك.") + '</p>' +
        '<div class="order-no">' + esc(no) + '</div>' +
        '<div class="actions">' +
          (wa ? '<a class="btn btn--gold" href="' + wa + '" target="_blank" rel="noopener">ابعت على واتساب</a>' : '<span class="sum-note">رقم واتساب المتجر لسه مش متسجل.</span>') +
          '<button class="btn btn--ghost" type="button" id="copy-order">كوّبي الأوردر</button>' +
          '<a class="btn btn--ghost" href="shop.html">رجوع للمنتجات</a>' +
        '</div>' +
        '<p class="sum-note" style="margin-top:14px">' + (S.whatsapp ? "" : "رقم واتساب هيتضاف للموقع قريب.") + '</p>';
      $("#co-main").hidden = true;
      box.hidden = false;
      writeCart([]);
      window.scrollTo({ top: 0, behavior: "smooth" });
      var cp = $("#copy-order");
      if (cp) cp.addEventListener("click", function () {
        if (navigator.clipboard) navigator.clipboard.writeText(msg).then(function () { toast("الأوردر اتكوّبي"); }, function () { toast("مش قادر أ copy — اختار النص يدوي"); });
        else toast("مش متاح على المتصفح ده");
      });
    }
  }

  /* ---------- تشغيل ---------- */
  function boot() {
    paintCount();
    paintGrids();
    initProduct();
    initCart();
    initCheckout();
    $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
    var wa = $("[data-wa]");
    if (wa && S.whatsapp) { wa.href = waLink("مرحبا، عايز أستفسر عن تيشيرتات حورس"); wa.hidden = false; }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
