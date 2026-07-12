"use strict";

const CONFIG = Object.freeze({
  flowUrl: "https://66132f55980fefc2831853d49749b3.f1.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/29/workflows/f7ab662dbe7645ed88a728b9c2f5b354/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=tz5xx6-ZrqFRmJquVqiXSeGzDamkFPg6KgzYwfGvMSE",
  waiverVersion: "2024-08-27",
  requestTimeoutMs: 20000
});

const form = document.getElementById("waiverForm");
const submitButton = document.getElementById("submitButton");
const participantType = document.getElementById("participantType");
const guardianFields = document.getElementById("guardianFields");
const statusMessage = document.getElementById("statusMessage");

document.getElementById("waiverVersionText").textContent = CONFIG.waiverVersion;
participantType.addEventListener("change", updateGuardianFields);
form.addEventListener("submit", submitWaiver);
updateGuardianFields();
prefillAuthenticatedUser();

function updateGuardianFields() {
  const isMinor = participantType.value === "minor";
  guardianFields.classList.toggle("hidden", !isMinor);
  guardianFields.setAttribute("aria-hidden", String(!isMinor));
  document.getElementById("guardianName").required = isMinor;
  document.getElementById("guardianEmail").required = isMinor;

  if (!isMinor) {
    document.getElementById("guardianName").value = "";
    document.getElementById("guardianEmail").value = "";
  }
}

function prefillAuthenticatedUser() {
  // Optional integration point. Set window.waiverUser before app.js loads:
  // window.waiverUser = { name: "Player Name", email: "player@example.com" };
  const user = window.waiverUser;
  if (!user || typeof user !== "object") return;

  if (user.name) document.getElementById("playerName").value = String(user.name);
  if (user.email) document.getElementById("playerEmail").value = String(user.email);
}

async function submitWaiver(event) {
  event.preventDefault();
  clearErrors();
  hideStatus();

  if (!validateForm()) return;
  if (!isConfigured()) {
    showStatus("The waiver form is not connected to Power Automate. Set CONFIG.flowUrl in app.js.", "error");
    return;
  }

  const payload = buildPayload();
  setSubmitting(true);

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CONFIG.requestTimeoutMs);

  try {
    const response = await fetch(CONFIG.flowUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const result = await readJsonSafely(response);
    if (!response.ok || result?.success === false) {
      throw new Error(result?.message || `Submission failed (${response.status}).`);
    }

    const acknowledgementId = result?.acknowledgementId || result?.id || "recorded";
    showStatus(`Waiver acknowledged successfully. Confirmation: ${acknowledgementId}`, "success");
    lockCompletedForm();
  } catch (error) {
    const message = error.name === "AbortError"
      ? "The submission timed out. Check your connection and try again."
      : error.message || "The waiver could not be submitted.";
    showStatus(message, "error");
    setSubmitting(false);
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function buildPayload() {
  const isMinor = participantType.value === "minor";
  const playerName = clean(document.getElementById("playerName").value);
  const playerEmail = clean(document.getElementById("playerEmail").value).toLowerCase();
  const guardianName = isMinor ? clean(document.getElementById("guardianName").value) : null;
  const guardianEmail = isMinor ? clean(document.getElementById("guardianEmail").value).toLowerCase() : null;

  return {
    waiverVersion: CONFIG.waiverVersion,
    waiverTitle: "Erjy Fun Cup Tournament Waiver",
    eventName: clean(document.getElementById("eventName").value),
    participantType: participantType.value,
    playerName,
    playerEmail,
    guardianName,
    guardianEmail,
    signedByName: clean(document.getElementById("typedSignature").value),
    accepted: document.getElementById("agreeCheckbox").checked,
    submittedUtc: new Date().toISOString(),
    sourceUrl: window.location.href,
    userAgent: navigator.userAgent,
    sendCopy: document.getElementById("sendCopy").checked
  };
}

function validateForm() {
  let valid = true;
  const isMinor = participantType.value === "minor";
  const values = {
    playerName: clean(document.getElementById("playerName").value),
    playerEmail: clean(document.getElementById("playerEmail").value),
    eventName: clean(document.getElementById("eventName").value),
    guardianName: clean(document.getElementById("guardianName").value),
    guardianEmail: clean(document.getElementById("guardianEmail").value),
    typedSignature: clean(document.getElementById("typedSignature").value)
  };

  if (!values.playerName) valid = setError("playerName", "Enter the player's full legal name.") && valid;
  if (!isEmail(values.playerEmail)) valid = setError("playerEmail", "Enter a valid player email address.") && valid;
  if (!values.eventName) valid = setError("eventName", "Enter the tournament or event name.") && valid;

  if (isMinor) {
    if (!values.guardianName) valid = setError("guardianName", "Enter the parent or guardian name.") && valid;
    if (!isEmail(values.guardianEmail)) valid = setError("guardianEmail", "Enter a valid parent or guardian email address.") && valid;
  }

  const expectedSigner = isMinor ? values.guardianName : values.playerName;
  if (!values.typedSignature) {
    valid = setError("typedSignature", "Type the signing person's full legal name.") && valid;
  } else if (normalizeName(values.typedSignature) !== normalizeName(expectedSigner)) {
    valid = setError("typedSignature", `The signature must match the ${isMinor ? "parent / guardian" : "player"} name.`) && valid;
  }

  if (!document.getElementById("agreeCheckbox").checked) {
    document.getElementById("agreeCheckboxError").textContent = "You must confirm that you have read and agree to the waiver.";
    valid = false;
  }

  if (!valid) {
    showStatus("Correct the highlighted fields before submitting.", "error");
    form.querySelector('[aria-invalid="true"]')?.focus();
  }
  return valid;
}

function setError(fieldId, message) {
  const field = document.getElementById(fieldId);
  field.setAttribute("aria-invalid", "true");
  document.getElementById(`${fieldId}Error`).textContent = message;
  return false;
}

function clearErrors() {
  form.querySelectorAll('[aria-invalid="true"]').forEach(el => el.removeAttribute("aria-invalid"));
  form.querySelectorAll(".field-error").forEach(el => { el.textContent = ""; });
}

function setSubmitting(isSubmitting) {
  submitButton.disabled = isSubmitting;
  submitButton.textContent = isSubmitting ? "Submitting..." : "Acknowledge waiver";
}

function lockCompletedForm() {
  form.querySelectorAll("input, select, button").forEach(el => { el.disabled = true; });
  submitButton.textContent = "Waiver acknowledged";
}

function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status ${type}`;
  statusMessage.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideStatus() {
  statusMessage.textContent = "";
  statusMessage.className = "status hidden";
}

function isConfigured() {
  return CONFIG.flowUrl && !CONFIG.flowUrl.includes("PASTE_POWER_AUTOMATE");
}

function clean(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function normalizeName(value) {
  return clean(value).toLocaleLowerCase();
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function readJsonSafely(response) {
  const text = await response.text();
  if (!text) return null;
  try { return JSON.parse(text); }
  catch { return { message: text }; }
}
