/* Tax Expert India — Razorpay checkout.
   The browser never sees the Key Secret. It asks create-order.php for an order,
   opens Razorpay Checkout, then sends the result to verify-payment.php to be proved. */
(function () {
  "use strict";

  var form = document.getElementById("pay-form");
  if (!form) return;

  var svc = document.getElementById("p-service");
  var amtWrap = document.getElementById("p-amount-wrap");
  var amt = document.getElementById("p-amount");
  var noteWrap = document.getElementById("p-note-wrap");
  var feeEl = document.getElementById("p-fee");
  var gstEl = document.getElementById("p-gst");
  var totEl = document.getElementById("p-total");
  var btn = document.getElementById("p-btn");
  var status = document.getElementById("p-status");
  var done = document.getElementById("p-done");
  var GST = Number(form.dataset.gst) || 0;

  function inr(n) {
    var s = String(Math.round(n)), last3 = s.slice(-3), rest = s.slice(0, -3);
    if (rest) last3 = "," + last3;
    return "₹" + rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + last3;
  }
  function currentFee() {
    if (svc.value === "custom") return Number(String(amt.value).replace(/[^\d]/g, "")) || 0;
    var o = svc.options[svc.selectedIndex];
    return Number(o && o.dataset.price) || 0;
  }
  function refresh() {
    var custom = svc.value === "custom";
    amtWrap.hidden = !custom;
    noteWrap.hidden = !custom;
    var fee = currentFee(), gst = Math.round(fee * GST / 100);
    if (feeEl) feeEl.textContent = inr(fee);
    if (gstEl) gstEl.textContent = inr(gst);
    totEl.textContent = inr(fee + gst);
    btn.textContent = fee > 0 ? "Pay " + inr(fee + gst) + " securely" : "Pay securely";
  }
  function show(kind, msg) {
    status.hidden = false;
    status.className = "form-status " + kind;
    status.textContent = msg;
  }
  function busy(on, label) {
    btn.disabled = on;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || "Working…"; }
    else if (btn.dataset.label) { btn.textContent = btn.dataset.label; }
  }

  svc.addEventListener("change", refresh);
  if (amt) amt.addEventListener("input", refresh);
  refresh();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.hidden = true;

    var phone = document.getElementById("p-phone");
    var digits = String(phone.value).replace(/\D/g, "");
    if (digits.length > 10 && digits.indexOf("91") === 0) digits = digits.slice(2);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      show("err", "Enter a valid 10-digit mobile number so we can match the payment to your file.");
      phone.focus();
      return;
    }
    if (currentFee() <= 0) {
      show("err", "Enter the amount you were quoted.");
      return;
    }
    if (typeof window.Razorpay !== "function") {
      show("err", "The payment window could not load. Check your connection and try again, or call us to pay another way.");
      return;
    }

    busy(true, "Starting secure checkout…");
    var data = new FormData(form);
    data.set("phone", digits);

    fetch("create-order.php", { method: "POST", body: data, headers: { Accept: "application/json" } })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: "Unexpected reply from the server." }; }); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || "Could not start the payment.");
        busy(false);
        var rz = new window.Razorpay({
          key: res.key_id,
          amount: res.amount,
          currency: res.currency,
          name: res.business,
          description: res.label,
          order_id: res.order_id,
          prefill: res.prefill,
          notes: { receipt: res.receipt },
          theme: { color: "#e45d0b" },
          modal: {
            ondismiss: function () {
              show("err", "Payment window closed. Nothing has been charged. You can try again any time.");
            }
          },
          handler: function (resp) {
            busy(true, "Confirming payment…");
            var v = new FormData();
            v.append("razorpay_payment_id", resp.razorpay_payment_id);
            v.append("razorpay_order_id", resp.razorpay_order_id);
            v.append("razorpay_signature", resp.razorpay_signature);
            fetch("verify-payment.php", { method: "POST", body: v, headers: { Accept: "application/json" } })
              .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
              .then(function (out) {
                busy(false);
                if (out && out.ok) {
                  form.hidden = true;
                  done.hidden = false;
                  document.getElementById("p-done-amt").textContent = out.amount;
                  document.getElementById("p-done-for").textContent = out.service;
                  document.getElementById("p-done-ref").textContent = out.payment;
                  done.scrollIntoView({ block: "center" });
                } else {
                  show("err", (out && out.error) ||
                    "Your payment went through but we could not confirm it here. Keep the reference " +
                    resp.razorpay_payment_id + " and call us — we will sort it out.");
                }
              })
              .catch(function () {
                busy(false);
                show("err", "Payment taken, but confirmation failed. Keep the reference " +
                  resp.razorpay_payment_id + " and call us.");
              });
          }
        });
        rz.on("payment.failed", function (ev) {
          show("err", "Payment failed: " + ((ev.error && ev.error.description) || "please try another method."));
        });
        rz.open();
      })
      .catch(function (err) {
        busy(false);
        show("err", err.message || "Could not start the payment. Please try again or call us.");
      });
  });
})();
