"use strict";

const CONFIG = Object.freeze({
  flowUrl:
    "https://66132f55980fefc2831853d49749b3.f1.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/29/workflows/f7ab662dbe7645ed88a728b9c2f5b354/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=tz5xx6-ZrqFRmJquVqiXSeGzDamkFPg6KgzYwfGvMSE",

  // A page can set its own waiver with data-waiver-version and
  // data-waiver-title on <body>. The defaults are the tournament waiver.
  waiverVersion:
    document.body.dataset.waiverVersion || "2026-07-12",
  waiverTitle:
    document.body.dataset.waiverTitle ||
    "Erjy Fun Cup Tournament Waiver",
  requestTimeoutMs: 20000
});

const form = document.getElementById("waiverForm");
const submitButton = document.getElementById("submitButton");
const statusMessage = document.getElementById("statusMessage");

const playerNameInput = document.getElementById("playerName");
const playerEmailInput = document.getElementById("playerEmail");
const typedSignatureInput = document.getElementById("typedSignature");
const adultConfirmationInput =
  document.getElementById("adultConfirmation");
const agreeCheckboxInput =
  document.getElementById("agreeCheckbox");

document.getElementById("waiverVersionText").textContent =
  CONFIG.waiverVersion;

form.addEventListener("submit", submitWaiver);

playerNameInput.addEventListener(
  "input",
  validateSignatureWhileTyping
);

typedSignatureInput.addEventListener(
  "input",
  validateSignatureWhileTyping
);

prefillAuthenticatedUser();

function prefillAuthenticatedUser() {
  const user = window.waiverUser;

  if (!user || typeof user !== "object") {
    return;
  }

  if (user.name) {
    playerNameInput.value = String(user.name);
  }

  if (user.email) {
    playerEmailInput.value = String(user.email);
  }
}

async function submitWaiver(event) {
  event.preventDefault();

  clearErrors();
  hideStatus();

  if (!validateForm()) {
    return;
  }

  const payload = buildPayload();

  console.log("Submitting waiver payload:", payload);

  setSubmitting(true);

  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    CONFIG.requestTimeoutMs
  );

  try {
    const response = await fetch(CONFIG.flowUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const result = await readResponseSafely(response);

    console.log("Flow response status:", response.status);
    console.log("Flow response body:", result);

    if (!response.ok) {
      throw new Error(
        result?.message ||
          `Submission failed with HTTP status ${response.status}.`
      );
    }

    if (result?.success === false) {
      throw new Error(
        result.message || "The flow rejected the waiver submission."
      );
    }

    const acknowledgementId =
      result?.acknowledgementId ||
      result?.id ||
      "recorded";

    showStatus(
      `Waiver acknowledged successfully. Confirmation: ${acknowledgementId}`,
      "success"
    );

    lockCompletedForm();
  } catch (error) {
    console.error("Waiver submission failed:", error);

    const message =
      error.name === "AbortError"
        ? "The submission timed out. Check your connection and try again."
        : error.message || "The waiver could not be submitted.";

    showStatus(message, "error");
    setSubmitting(false);
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function buildPayload() {
  const playerName = clean(playerNameInput.value);
  const playerEmail = clean(playerEmailInput.value).toLowerCase();
  const signedByName = clean(typedSignatureInput.value);

  return {
    waiverVersion: CONFIG.waiverVersion,
    waiverTitle: CONFIG.waiverTitle,
    playerName,
    playerEmail,
    signedByName,
    adultConfirmed: adultConfirmationInput.checked,
    accepted: agreeCheckboxInput.checked,
    submittedUtc: new Date().toISOString(),
    sourceUrl: window.location.href,
    userAgent: navigator.userAgent
  };
}

function validateForm() {
  let valid = true;

  const playerName = clean(playerNameInput.value);
  const playerEmail = clean(playerEmailInput.value);
  const signedByName = clean(typedSignatureInput.value);

  if (!playerName) {
    setError(
      "playerName",
      "Enter the player's full legal name."
    );
    valid = false;
  }

  if (!isEmail(playerEmail)) {
    setError(
      "playerEmail",
      "Enter a valid player email address."
    );
    valid = false;
  }

  if (!signedByName) {
    setError(
      "typedSignature",
      "Enter the player's full legal name as the electronic signature."
    );
    valid = false;
  } else if (!namesMatchExactly(playerName, signedByName)) {
    setError(
      "typedSignature",
      "Electronic signature must exactly match the player full legal name."
    );
    valid = false;
  }

  if (!adultConfirmationInput.checked) {
    document.getElementById(
      "adultConfirmationError"
    ).textContent =
      "You must confirm that you are at least 18 years of age.";

    valid = false;
  }

  if (!agreeCheckboxInput.checked) {
    document.getElementById(
      "agreeCheckboxError"
    ).textContent =
      "You must confirm that you have read and agree to the waiver.";

    valid = false;
  }

  if (!valid) {
    showStatus(
      "Correct the highlighted fields before submitting.",
      "error"
    );

    form
      .querySelector('[aria-invalid="true"]')
      ?.focus();
  }

  return valid;
}

function validateSignatureWhileTyping() {
  const playerName = clean(playerNameInput.value);
  const signedByName = clean(typedSignatureInput.value);

  if (!signedByName) {
    clearFieldError("typedSignature");
    return;
  }

  if (
    playerName &&
    !namesMatchExactly(playerName, signedByName)
  ) {
    setError(
      "typedSignature",
      "Electronic signature must exactly match the player full legal name."
    );
  } else {
    clearFieldError("typedSignature");
  }
}

function namesMatchExactly(playerName, signedByName) {
  return clean(playerName) === clean(signedByName);
}

function setError(fieldId, message) {
  const field = document.getElementById(fieldId);

  field.setAttribute("aria-invalid", "true");

  document.getElementById(
    `${fieldId}Error`
  ).textContent = message;
}

function clearFieldError(fieldId) {
  const field = document.getElementById(fieldId);

  field.removeAttribute("aria-invalid");

  document.getElementById(
    `${fieldId}Error`
  ).textContent = "";
}

function clearErrors() {
  form
    .querySelectorAll('[aria-invalid="true"]')
    .forEach((element) => {
      element.removeAttribute("aria-invalid");
    });

  form
    .querySelectorAll(".field-error")
    .forEach((element) => {
      element.textContent = "";
    });
}

function setSubmitting(isSubmitting) {
  submitButton.disabled = isSubmitting;

  submitButton.textContent = isSubmitting
    ? "Submitting..."
    : "Acknowledge waiver";
}

function lockCompletedForm() {
  form
    .querySelectorAll("input, button")
    .forEach((element) => {
      element.disabled = true;
    });

  submitButton.textContent =
    "Waiver acknowledged";
}

function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status ${type}`;

  statusMessage.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
}

function hideStatus() {
  statusMessage.textContent = "";
  statusMessage.className = "status hidden";
}

function clean(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ");
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function readResponseSafely(response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return {
      message: text
    };
  }
}
