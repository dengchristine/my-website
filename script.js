const topbar = document.querySelector(".topbar");
const submitBtn = document.querySelector("#submitBtn");
const formNote = document.querySelector("#formNote");
const generateImageBtn = document.querySelector("#generateImageBtn");
const imagePrompt = document.querySelector("#imagePrompt");
const imageModel = document.querySelector("#imageModel");
const imageSize = document.querySelector("#imageSize");
const imageStatus = document.querySelector("#imageStatus");
const imagePreview = document.querySelector("#imagePreview");

function syncTopbar() {
  topbar?.classList.toggle("is-scrolled", window.scrollY > 24);
}

window.addEventListener("scroll", syncTopbar, { passive: true });
syncTopbar();

submitBtn?.addEventListener("click", () => {
  formNote.textContent = "Submitted. Connect this form to WeChat, WeCom, or a CRM when publishing.";
  submitBtn.textContent = "Submitted";
  submitBtn.disabled = true;
});

function setImageStatus(text) {
  imageStatus.textContent = text;
}

function renderImage(url) {
  imagePreview.innerHTML = "";
  const img = document.createElement("img");
  img.src = url.startsWith("http") || url.startsWith("data:") ? url : `data:image/png;base64,${url}`;
  img.alt = "AI generated marketing visual";
  imagePreview.appendChild(img);
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function pollImageTask(taskId) {
  for (let attempt = 1; attempt <= 60; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 3000));
    const data = await requestJson(`/api/images/tasks/${encodeURIComponent(taskId)}`);
    if (data.images?.length) {
      renderImage(data.images[0]);
      setImageStatus("Done.");
      return;
    }
    const status = data.status || "processing";
    setImageStatus(`Generating: ${status}. Poll ${attempt}/60...`);
    if (["failed", "error", "cancelled"].includes(String(status).toLowerCase())) {
      throw new Error("Image generation failed. Please adjust the prompt and try again.");
    }
  }
  throw new Error("The image task is still processing. Please try again later.");
}

generateImageBtn?.addEventListener("click", async () => {
  if (location.hostname.endsWith("github.io")) {
    imagePreview.innerHTML = "<span>Image generation needs a backend proxy.</span>";
    setImageStatus("GitHub Pages is static. Run node server.js locally, or add a backend proxy before using this tool online.");
    return;
  }

  const prompt = imagePrompt.value.trim();
  if (!prompt) {
    setImageStatus("Please enter a prompt first.");
    return;
  }

  generateImageBtn.disabled = true;
  generateImageBtn.textContent = "Generating...";
  imagePreview.innerHTML = "<span>Submitting image task...</span>";
  setImageStatus("Submitting to image model.");

  try {
    const data = await requestJson("/api/images/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        model: imageModel.value,
        size: imageSize.value,
        quality: "standard",
      }),
    });

    if (data.images?.length) {
      renderImage(data.images[0]);
      setImageStatus("Done.");
    } else if (data.taskId) {
      setImageStatus("Task submitted. Waiting for result.");
      await pollImageTask(data.taskId);
    } else {
      throw new Error("No image URL or task ID returned by API.");
    }
  } catch (error) {
    imagePreview.innerHTML = "<span>Generation failed</span>";
    setImageStatus(error.message);
  } finally {
    generateImageBtn.disabled = false;
    generateImageBtn.textContent = "生成图片";
  }
});
