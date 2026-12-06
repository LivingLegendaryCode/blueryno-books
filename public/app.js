// public/app.js

document.addEventListener("DOMContentLoaded", () => {
  const payslipBtn = document.querySelector("[data-print-payslip]");
  if (payslipBtn) {
    payslipBtn.addEventListener("click", () => {
      window.print();
    });
  }

  const invoiceBtn = document.querySelector("[data-print-invoice]");
  if (invoiceBtn) {
    invoiceBtn.addEventListener("click", () => {
      window.print();
    });
  }

  const reportBtn = document.querySelector("[data-print-report]");
  if (reportBtn) {
    reportBtn.addEventListener("click", () => {
      window.print();
    });
  }

  const receiptInputs = document.querySelectorAll('input[type="file"][data-compress="receipt"]');
  receiptInputs.forEach((input) => {
    input.addEventListener("change", async () => {
      const file = input.files && input.files[0];
      if (!file || !file.type.startsWith("image/")) return;

      try {
        const compressed = await compressImage(file, 1600, 0.8);
        if (!compressed) return;

        const dt = new DataTransfer();
        dt.items.add(compressed);
        input.files = dt.files;
      } catch (_err) {
        // If compression fails, keep original file.
      }
    });
  });
});

async function compressImage(file, maxSize, quality) {
  const dataUrl = await readAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", quality);
  });
  if (!blob) return null;

  return new File([blob], replaceExt(file.name, "jpg"), { type: "image/jpeg" });
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function replaceExt(name, ext) {
  const base = name.replace(/\.[^/.]+$/, "");
  return `${base}.${ext}`;
}
