/* ==========================================================================
   Form validation & simulated submission.
   Any <form data-validate> with a sibling [data-success] works out of the box.
   ========================================================================== */
(function (global) {
  "use strict";

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE = /^[+]?[\d\s\-()]{10,16}$/;
  var URLISH = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/;

  function fieldOf(input) {
    return input.closest(".field") || input.closest(".file-drop") || input.parentNode;
  }

  function setError(input, message) {
    var field = fieldOf(input);
    field.classList.add("has-error");
    var msg = field.querySelector(".field__error");
    if (msg && message) {
      var textNode = msg.childNodes[msg.childNodes.length - 1];
      if (textNode && textNode.nodeType === 3) textNode.nodeValue = message;
    }
    input.setAttribute("aria-invalid", "true");
  }

  function clearError(input) {
    var field = fieldOf(input);
    field.classList.remove("has-error");
    input.removeAttribute("aria-invalid");
  }

  function validateInput(input) {
    var value = (input.value || "").trim();
    var type = input.type;
    var required = input.hasAttribute("required");

    if (input.type === "file") {
      if (required && (!input.files || !input.files.length)) {
        setError(input, "Please attach a file");
        return false;
      }
      clearError(input);
      return true;
    }

    if (required && !value) {
      setError(input, input.dataset.errorRequired || "This field is required");
      return false;
    }
    if (!value) { clearError(input); return true; }

    if (type === "email" && !EMAIL.test(value)) {
      setError(input, "Enter a valid email address");
      return false;
    }
    if (type === "tel" && !PHONE.test(value)) {
      setError(input, "Enter a valid phone number");
      return false;
    }
    if (type === "url" && !URLISH.test(value)) {
      setError(input, "Enter a valid link");
      return false;
    }
    if (input.tagName === "SELECT" && required && !value) {
      setError(input, "Please choose an option");
      return false;
    }
    if (input.dataset.minLength && value.length < +input.dataset.minLength) {
      setError(input, "Please write at least " + input.dataset.minLength + " characters");
      return false;
    }

    clearError(input);
    return true;
  }

  function collect(form) {
    return Array.prototype.slice.call(
      form.querySelectorAll("input, select, textarea")
    ).filter(function (el) {
      return el.type !== "hidden" && el.type !== "submit" && !el.disabled;
    });
  }

  function validate(form) {
    var inputs = collect(form);
    var firstInvalid = null;
    var ok = true;
    inputs.forEach(function (input) {
      if (!validateInput(input)) {
        ok = false;
        if (!firstInvalid) firstInvalid = input;
      }
    });
    if (firstInvalid) {
      firstInvalid.focus();
      var rect = firstInvalid.getBoundingClientRect();
      if (rect.top < 120 || rect.bottom > window.innerHeight) {
        window.scrollTo({
          top: rect.top + window.scrollY - 160,
          behavior: global.UI && global.UI.reduceMotion ? "auto" : "smooth"
        });
      }
    }
    return ok;
  }

  /* Live re-validation once a field has already errored. */
  function bindLive(form) {
    collect(form).forEach(function (input) {
      var evt = input.tagName === "SELECT" || input.type === "file" ? "change" : "blur";
      input.addEventListener(evt, function () {
        if (input.value || input.hasAttribute("required")) validateInput(input);
      });
      input.addEventListener("input", function () {
        if (fieldOf(input).classList.contains("has-error")) validateInput(input);
      });
    });
  }

  /**
   * Wire a form: validation, loading state, simulated submit.
   * @param {HTMLFormElement} form
   * @param {Function} [onSuccess] called after the simulated round-trip
   */
  function bind(form, onSuccess) {
    if (!form || form.dataset.bound) return;
    form.dataset.bound = "1";
    bindLive(form);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validate(form)) {
        if (global.UI) global.UI.toast("Check the highlighted fields", "A few details still need attention.", "alert");
        return;
      }

      var btn = form.querySelector('button[type="submit"], .btn[type="submit"]');
      if (btn) btn.classList.add("is-loading");

      setTimeout(function () {
        if (btn) btn.classList.remove("is-loading");
        if (typeof onSuccess === "function") {
          onSuccess(form);
          return;
        }
        var success = form.parentNode.querySelector("[data-success]");
        if (success) {
          form.classList.add("hidden");
          success.classList.add("is-visible");
          var rect = success.getBoundingClientRect();
          if (rect.top < 0) {
            window.scrollTo({ top: rect.top + window.scrollY - 140, behavior: "smooth" });
          }
        }
        if (global.UI) {
          global.UI.toast(
            form.dataset.successTitle || "Message sent",
            form.dataset.successMessage || "We will get back to you within one working day."
          );
        }
      }, 900);
    });
  }

  /* -------------------------------------------------- file drop widget -- */
  function initFileDrops(root) {
    (root || document).querySelectorAll(".file-drop").forEach(function (drop) {
      if (drop.dataset.bound) return;
      drop.dataset.bound = "1";
      var input = drop.querySelector('input[type="file"]');
      var label = drop.querySelector(".file-drop__text");
      var original = label ? label.textContent : "";

      if (!input) return;

      input.addEventListener("change", function () {
        if (input.files && input.files.length) {
          var f = input.files[0];
          var size = (f.size / 1024 / 1024).toFixed(2);
          if (label) label.textContent = f.name + " · " + size + " MB";
          drop.classList.add("is-filled");
          validateInput(input);
        } else if (label) {
          label.textContent = original;
          drop.classList.remove("is-filled");
        }
      });

      ["dragenter", "dragover"].forEach(function (evt) {
        drop.addEventListener(evt, function (e) {
          e.preventDefault();
          drop.classList.add("is-drag");
        });
      });
      ["dragleave", "drop"].forEach(function (evt) {
        drop.addEventListener(evt, function (e) {
          e.preventDefault();
          drop.classList.remove("is-drag");
        });
      });
      drop.addEventListener("drop", function (e) {
        if (e.dataTransfer && e.dataTransfer.files.length) {
          input.files = e.dataTransfer.files;
          input.dispatchEvent(new Event("change"));
        }
      });
    });
  }

  function autoBind() {
    document.querySelectorAll("form[data-validate]").forEach(function (form) {
      bind(form);
    });
    initFileDrops();
  }

  global.FORMS = {
    bind: bind,
    validate: validate,
    validateInput: validateInput,
    initFileDrops: initFileDrops
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoBind);
  } else {
    autoBind();
  }
})(window);
