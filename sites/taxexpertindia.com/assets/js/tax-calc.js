/* Tax Expert India — income tax calculator (old vs new regime)
   Rates: tax year 2026-27 and FY 2025-26 (unchanged by Budget 2026). Resident individuals.
   Excludes income taxed at special rates (capital gains on shares, lottery etc.). */
(function (root) {
  "use strict";

  var NEW_SLABS = [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]];

  function oldSlabs(age) {
    var exempt = age === "80plus" ? 500000 : age === "60to79" ? 300000 : 250000;
    var slabs = [[exempt, 0]];
    if (exempt < 500000) slabs.push([500000, 0.05]);
    slabs.push([1000000, 0.20], [Infinity, 0.30]);
    return slabs;
  }

  function slabTax(income, slabs) {
    var tax = 0, lower = 0;
    for (var i = 0; i < slabs.length; i++) {
      var upper = slabs[i][0], rate = slabs[i][1];
      if (income > lower) tax += (Math.min(income, upper) - lower) * rate;
      lower = upper;
      if (income <= upper) break;
    }
    return tax;
  }

  function surchargeRate(income, regime) {
    if (income > 50000000) return regime === "new" ? 0.25 : 0.37;
    if (income > 20000000) return 0.25;
    if (income > 10000000) return 0.15;
    if (income > 5000000) return 0.10;
    return 0;
  }

  // Tax after rebate, with surcharge and marginal relief on surcharge. Returns {base, surcharge}.
  function taxWithSurcharge(income, regime, baseFn) {
    var base = baseFn(income);
    var rate = surchargeRate(income, regime);
    var surcharge = base * rate;
    if (rate > 0) {
      var thresholds = [5000000, 10000000, 20000000, 50000000];
      var t = 0;
      for (var i = 0; i < thresholds.length; i++) if (income > thresholds[i]) t = thresholds[i];
      var atT = baseFn(t) * (1 + surchargeRate(t, regime));
      var cap = atT + (income - t);
      if (base + surcharge > cap) surcharge = Math.max(0, cap - base);
    }
    return { base: base, surcharge: surcharge };
  }

  function clamp(v, max) { v = Math.max(0, Number(v) || 0); return max == null ? v : Math.min(v, max); }
  function round10(v) { return Math.round(v / 10) * 10; }

  function compute(input) {
    var age = input.age || "below60";
    var salary = clamp(input.salary);
    var business = clamp(input.business);
    var other = clamp(input.other);
    var gross = salary + business + other;

    // ----- new regime
    var sdNew = Math.min(75000, salary);
    var taxableNew = round10(Math.max(0, gross - sdNew));
    var newBase = function (inc) {
      var t = slabTax(inc, NEW_SLABS);
      if (inc <= 1200000) return 0;                 // rebate: no tax up to ₹12 lakh
      return Math.min(t, inc - 1200000);             // marginal relief just above ₹12 lakh
    };
    var n = taxWithSurcharge(taxableNew, "new", newBase);

    // ----- old regime
    var sdOld = Math.min(50000, salary);
    var hra = Math.min(clamp(input.hra), Math.max(0, salary - sdOld));
    var d80c = clamp(input.d80c, 150000);
    var selfCap = age === "below60" ? 25000 : 50000;
    var d80dSelf = clamp(input.d80dSelf, selfCap);
    var d80dParents = clamp(input.d80dParents, 50000);
    var homeLoan = clamp(input.homeLoan, 200000);
    var nps = clamp(input.nps, 50000);
    var otherDed = clamp(input.otherDed);
    var oldDeductions = sdOld + hra + d80c + d80dSelf + d80dParents + homeLoan + nps + otherDed;
    var taxableOld = round10(Math.max(0, gross - oldDeductions));
    var slabsOld = oldSlabs(age);
    var oldBase = function (inc) {
      var t = slabTax(inc, slabsOld);
      if (inc <= 500000) return 0;                   // rebate: no tax up to ₹5 lakh
      return t;
    };
    var o = taxWithSurcharge(taxableOld, "old", oldBase);

    function finish(parts, taxable, deductions) {
      var cess = (parts.base + parts.surcharge) * 0.04;
      var total = round10(parts.base + parts.surcharge + cess);
      return {
        taxable: taxable,
        deductions: deductions,
        tax: Math.round(parts.base),
        surcharge: Math.round(parts.surcharge),
        cess: Math.round(cess),
        total: total,
        effective: gross > 0 ? total / gross : 0
      };
    }

    var resNew = finish(n, taxableNew, sdNew);
    var resOld = finish(o, taxableOld, oldDeductions);
    var better = resNew.total < resOld.total ? "new" : resOld.total < resNew.total ? "old" : "equal";
    return { gross: gross, newRegime: resNew, oldRegime: resOld, better: better, saving: Math.abs(resNew.total - resOld.total) };
  }

  root.TaxCalc = { compute: compute, slabTax: slabTax };
  if (typeof module !== "undefined" && module.exports) module.exports = root.TaxCalc;

  // ----- page wiring
  if (typeof document === "undefined") return;
  var form = document.getElementById("tax-calc");
  if (!form) return;

  function inr(n) {
    var s = String(Math.round(n));
    var neg = s.charAt(0) === "-"; if (neg) s = s.slice(1);
    var last3 = s.slice(-3), rest = s.slice(0, -3);
    if (rest) last3 = "," + last3;
    rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    return (neg ? "-₹" : "₹") + rest + last3;
  }
  function num(id) {
    var el = document.getElementById(id);
    return el ? Number(String(el.value).replace(/[^\d.]/g, "")) || 0 : 0;
  }
  function set(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }

  function update() {
    var r = compute({
      age: (form.querySelector('input[name="age"]:checked') || {}).value,
      salary: num("tc-salary"), business: num("tc-business"), other: num("tc-other"),
      hra: num("tc-hra"), d80c: num("tc-80c"), d80dSelf: num("tc-80d-self"), d80dParents: num("tc-80d-parents"),
      homeLoan: num("tc-homeloan"), nps: num("tc-nps"), otherDed: num("tc-otherded")
    });
    [["new", r.newRegime], ["old", r.oldRegime]].forEach(function (pair) {
      var k = pair[0], v = pair[1];
      set("tc-" + k + "-taxable", inr(v.taxable));
      set("tc-" + k + "-ded", inr(v.deductions));
      set("tc-" + k + "-tax", inr(v.tax));
      set("tc-" + k + "-sur", inr(v.surcharge));
      set("tc-" + k + "-cess", inr(v.cess));
      set("tc-" + k + "-total", inr(v.total));
      set("tc-" + k + "-month", inr(v.total / 12) + " a month");
      set("tc-" + k + "-eff", (v.effective * 100).toFixed(1) + "% of income");
      var card = document.getElementById("tc-card-" + k);
      if (card) card.classList.toggle("is-better", r.better === k);
    });
    set("tc-mini-new", inr(r.newRegime.total));
    set("tc-mini-old", inr(r.oldRegime.total));
    var verdict = document.getElementById("tc-verdict");
    if (verdict) {
      if (r.gross <= 0) verdict.textContent = "Enter your income to compare both regimes.";
      else if (r.better === "equal") verdict.textContent = "Both regimes give the same tax: " + inr(r.newRegime.total) + ".";
      else verdict.textContent = (r.better === "new" ? "The new regime" : "The old regime") + " saves you " + inr(r.saving) + " this year.";
    }
  }

  // show amounts with Indian digit grouping when a field loses focus
  form.querySelectorAll(".money input").forEach(function (el) {
    el.addEventListener("blur", function () {
      var v = Number(String(el.value).replace(/[^\d]/g, ""));
      el.value = v ? inr(v).replace("₹", "") : "";
    });
    el.addEventListener("focus", function () { el.value = String(el.value).replace(/,/g, ""); });
  });

  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("submit", function (e) { e.preventDefault(); update(); });
  var reset = document.getElementById("tc-reset");
  if (reset) reset.addEventListener("click", function () { setTimeout(update, 0); });
  update();
})(typeof window !== "undefined" ? window : this);
