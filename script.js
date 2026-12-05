"use strict";

(() => {
  const tabs = Array.from(document.querySelectorAll(".tab"));
  const panels = {
    website: document.getElementById("panel-website"),
    text: document.getElementById("panel-text"),
    wifi: document.getElementById("panel-wifi"),
  };
  const qrMount = document.getElementById("qr-mount");
  const previewEmpty = document.getElementById("preview-empty");
  const statusMessage = document.getElementById("status-message");
  const previewCaption = document.getElementById("preview-caption");
  const downloadPng = document.getElementById("download-png");
  const downloadSvg = document.getElementById("download-svg");
  const logoInput = document.getElementById("logo-input");
  const logoName = document.getElementById("logo-name");
  const removeLogoButton = document.getElementById("remove-logo");

  let activeKind = "website";
  let logoData = undefined;
  let qrCode = null;
  let qrIsVisible = false;

  const colorForeground = document.getElementById("foreground-input");
  const colorBackground = document.getElementById("background-input");
  const sizeInput = document.getElementById("size-input");

  function getQrData() {
    if (activeKind === "website") {
      const rawUrl = document.getElementById("website-input").value.trim();
      if (!rawUrl) {
        return { error: "Enter a website URL to create your QR code." };
      }
      if (/\s/.test(rawUrl)) {
        return { error: "Remove spaces from the website address, or encode them as %20." };
      }

      const normalizedUrl = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      try {
        const url = new URL(normalizedUrl);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          return { error: "Use a website address that starts with http:// or https://." };
        }
        return { data: url.href };
      } catch {
        return { error: "That doesn't look like a valid website URL yet." };
      }
    }

    if (activeKind === "text") {
      const text = document.getElementById("text-input").value.trim();
      return text ? { data: text } : { error: "Add a message to create your QR code." };
    }

    const ssid = document.getElementById("ssid-input").value;
    const password = document.getElementById("password-input").value;
    const encryption = document.getElementById("encryption-input").value;
    if (!ssid.trim()) {
      return { error: "Enter the Wi-Fi network name (SSID)." };
    }
    if (encryption !== "nopass" && !password) {
      return { error: "Enter the Wi-Fi password, or choose None for an open network." };
    }

    const escapeWifiValue = (value) => value.replace(/([\\;,":])/g, "\\$1");
    const wifiData = `WIFI:T:${encryption};S:${escapeWifiValue(ssid)};${encryption === "nopass" ? "" : `P:${escapeWifiValue(password)};`}H:false;;`;
    return { data: wifiData };
  }

  function getOptions(data) {
    const size = Number(sizeInput.value);
    return {
      width: size,
      height: size,
      type: "svg",
      data,
      image: logoData,
      margin: 12,
      qrOptions: {
        errorCorrectionLevel: logoData ? "H" : "Q",
      },
      imageOptions: {
        hideBackgroundDots: true,
        imageSize: 0.22,
        margin: 4,
        crossOrigin: "anonymous",
      },
      dotsOptions: {
        color: colorForeground.value,
        type: "rounded",
      },
      cornersSquareOptions: {
        color: colorForeground.value,
        type: "extra-rounded",
      },
      cornersDotOptions: {
        color: colorForeground.value,
        type: "dot",
      },
      backgroundOptions: {
        color: colorBackground.value,
      },
    };
  }

  function setInvalidState(message) {
    statusMessage.textContent = message;
    qrMount.replaceChildren();
    qrIsVisible = false;
    previewEmpty.hidden = false;
    downloadPng.disabled = true;
    downloadSvg.disabled = true;
  }

  function renderQr() {
    const result = getQrData();
    if (result.error) {
      setInvalidState(result.error);
      return;
    }

    if (typeof window.QRCodeStyling !== "function") {
      setInvalidState("The QR code library couldn't load. Check your internet connection and refresh.");
      return;
    }

    try {
      const options = getOptions(result.data);
      if (!qrCode) {
        qrCode = new window.QRCodeStyling(options);
      } else {
        qrCode.update(options);
      }

      if (!qrIsVisible) {
        qrCode.append(qrMount);
        qrIsVisible = true;
      }
      previewEmpty.hidden = true;
      statusMessage.textContent = "";
      downloadPng.disabled = false;
      downloadSvg.disabled = false;
      previewCaption.textContent = activeKind === "wifi"
        ? "Ready to connect with a quick scan."
        : activeKind === "text"
          ? "Your message, ready to share."
          : "A little square with a lot to say.";
    } catch (error) {
      console.error("Unable to generate QR code:", error);
      setInvalidState("We couldn't generate this code. Try another value or remove the logo.");
    }
  }

  function activateTab(kind, focusTab) {
    activeKind = kind;
    tabs.forEach((tab) => {
      const isActive = tab.dataset.kind === kind;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
      if (isActive && focusTab) tab.focus();
    });
    Object.entries(panels).forEach(([panelKind, panel]) => {
      panel.hidden = panelKind !== kind;
    });
    renderQr();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab.dataset.kind, false));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : -1;
      const next = tabs[(index + step + tabs.length) % tabs.length];
      activateTab(next.dataset.kind, true);
    });
  });

  [
    "website-input",
    "text-input",
    "ssid-input",
    "password-input",
    "encryption-input",
    "foreground-input",
    "background-input",
    "size-input",
  ].forEach((id) => {
    const input = document.getElementById(id);
    input.addEventListener("input", renderQr);
    input.addEventListener("change", renderQr);
  });

  logoInput.addEventListener("change", () => {
    const file = logoInput.files && logoInput.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      statusMessage.textContent = "Choose a PNG, JPEG, WebP, or GIF image.";
      logoInput.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      statusMessage.textContent = "That image is larger than 2 MB. Choose a smaller logo.";
      logoInput.value = "";
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result !== "string") {
        statusMessage.textContent = "We couldn't read that image. Try another file.";
        return;
      }
      logoData = reader.result;
      logoName.textContent = file.name;
      removeLogoButton.hidden = false;
      renderQr();
    });
    reader.addEventListener("error", () => {
      statusMessage.textContent = "We couldn't read that image. Try another file.";
    });
    reader.readAsDataURL(file);
  });

  removeLogoButton.addEventListener("click", () => {
    logoData = undefined;
    logoInput.value = "";
    logoName.textContent = "Upload an image";
    removeLogoButton.hidden = true;
    renderQr();
  });

  function download(extension) {
    if (!qrCode || !qrIsVisible) return;
    try {
      qrCode.download({ name: "proxii-qr-code", extension });
    } catch (error) {
      console.error(`Unable to download ${extension.toUpperCase()} QR code:`, error);
      statusMessage.textContent = "The download didn't start. Please try again.";
    }
  }

  downloadPng.addEventListener("click", () => download("png"));
  downloadSvg.addEventListener("click", () => download("svg"));
  document.querySelector(".back-to-top").addEventListener("click", (event) => {
    event.preventDefault();
    document.querySelector(".generator").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("current-year").textContent = String(new Date().getFullYear());

  renderQr();
})();
