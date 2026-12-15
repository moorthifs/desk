/* Tax Expert India — site script: navigation, enquiry forms, live due-date list */
(function () {
  "use strict";

  /* ----- mobile navigation ----- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  document.querySelectorAll(".mega-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var li = btn.closest(".has-mega");
      var open = li.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    document.querySelectorAll(".has-mega.open").forEach(function (li) {
      li.classList.remove("open");
      var b = li.querySelector(".mega-toggle");
      if (b) b.setAttribute("aria-expanded", "false");
    });
  });

  /* ----- footer year ----- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ----- enquiry forms (posted to contact.php) ----- */
  var loadedAt = Date.now();
  document.querySelectorAll("form.lead-form").forEach(function (form) {
    var ts = form.querySelector('input[name="ts"]');
    if (ts) ts.value = String(Math.floor(loadedAt / 1000));
    var status = form.querySelector(".form-status");
    var submit = form.querySelector('button[type="submit"]');

    function show(kind, text) {
      if (!status) return;
      status.hidden = false;
      status.className = "form-status " + kind;
      status.textContent = text;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var phone = form.querySelector('input[name="phone"]');
      if (phone) {
        var digits = phone.value.replace(/\D/g, "");
        if (digits.length > 10 && digits.indexOf("91") === 0) digits = digits.slice(2);
        if (digits.length !== 10) {
          show("err", "Enter a 10-digit mobile number so we can call you back.");
          phone.focus();
          return;
        }
      }
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      if (submit) { submit.disabled = true; submit.dataset.label = submit.textContent; submit.textContent = "Sending…"; }
      var data = new FormData(form);
      data.append("ajax", "1");
      data.append("page", document.title);
      fetch(form.getAttribute("action") || "contact.php", { method: "POST", body: data, headers: { "Accept": "application/json" } })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .then(function (res) {
          if (res && res.ok) {
            form.reset();
            show("ok", "Thanks! We've received your request. An expert will call you within one working day.");
          } else {
            show("err", (res && res.error) || ("We couldn't send your request right now. Please call or WhatsApp us at " + (form.dataset.phone || "our office number") + "."));
          }
        })
        .catch(function () {
          show("err", "We couldn't send your request right now. Please call or WhatsApp us at " + (form.dataset.phone || "our office number") + ".");
        })
        .then(function () {
          if (submit) { submit.disabled = false; submit.textContent = submit.dataset.label || "Submit"; }
        });
    });
  });

  /* ----- upcoming due dates (recomputed from today's date) ----- */
  var listEl = document.querySelector("[data-due-list]");
  var rulesEl = document.getElementById("due-rules");
  if (listEl && rulesEl) {
    var rules;
    try { rules = JSON.parse(rulesEl.textContent); } catch (err) { rules = null; }
    if (rules && rules.length) {
      var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var horizon = new Date(today); horizon.setDate(horizon.getDate() + 75);
      var items = [];
      for (var offset = 0; offset < 4; offset++) {
        var y = today.getFullYear(), m = today.getMonth() + offset;
        y += Math.floor(m / 12); m = m % 12;
        rules.forEach(function (r) {
          if (r.months && r.months.indexOf(m + 1) === -1) return;
          var d = new Date(y, m, r.day);
          if (d < today || d > horizon) return;
          items.push({ date: d, rule: r });
        });
      }
      items.sort(function (a, b) { return a.date - b.date; });
      var limit = parseInt(listEl.getAttribute("data-limit") || "6", 10);
      items = items.slice(0, limit);
      if (items.length) {
        listEl.innerHTML = "";
        items.forEach(function (it) {
          var days = Math.round((it.date - today) / 86400000);
          var li = document.createElement("li");
          var box = document.createElement("div"); box.className = "date-box";
          var b = document.createElement("b"); b.textContent = String(it.date.getDate());
          var s = document.createElement("span"); s.textContent = MONTHS[it.date.getMonth()];
          box.appendChild(b); box.appendChild(s);
          var what = document.createElement("div"); what.className = "date-what";
          var st = document.createElement("strong"); st.textContent = it.rule.label;
          var sp = document.createElement("span"); sp.textContent = it.rule.who;
          what.appendChild(st); what.appendChild(sp);
          var inn = document.createElement("div");
          inn.className = "date-in" + (days <= 7 ? " soon" : "");
          inn.textContent = days === 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + " days";
          li.appendChild(box); li.appendChild(what); li.appendChild(inn);
          listEl.appendChild(li);
        });
      }
    }
  }
})();
