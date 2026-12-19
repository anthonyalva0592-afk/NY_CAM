
const video = document.getElementById("preview");
const placeholder = document.getElementById("placeholder");
const statusText = document.getElementById("cameraStatus");

let stream = null;
let facingMode = "environment";
let recorder = null;
let recordedChunks = [];
let recording = false;

const photoButton = document.getElementById("photo");
const recordButton = document.getElementById("record");
const zoomControl = document.getElementById("zoom");
const flashButton = document.getElementById("flash");

function setStatus(message) {
  statusText.textContent = message;
}

async function startCamera() {
  try {
    stopCamera();

    const resolution = document.getElementById("resolution").value;
    const [width, height] = resolution.split("x").map(Number);

    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: facingMode,
        width: { ideal: width },
        height: { ideal: height }
      }
    });

    video.srcObject = stream;
    video.style.display = "block";
    placeholder.style.display = "none";

    await video.play();

    const track = stream.getVideoTracks()[0];
    const capabilities = track.getCapabilities?.() || {};

    if (capabilities.zoom) {
      zoomControl.min = capabilities.zoom.min;
      zoomControl.max = capabilities.zoom.max;
      zoomControl.step = capabilities.zoom.step || 0.1;
      zoomControl.value = capabilities.zoom.min;
    } else {
      zoomControl.min = 1;
      zoomControl.max = 1;
      zoomControl.value = 1;
    }

    flashButton.disabled = !capabilities.torch;
    setStatus("CÁMARA ACTIVA");

  } catch (error) {
    console.error(error);
    setStatus("ERROR: " + error.message);
  }
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }

  video.srcObject = null;
}

document.getElementById("startCamera")
  .addEventListener("click", startCamera);

document.getElementById("switchCamera")
  .addEventListener("click", async () => {
    facingMode =
      facingMode === "environment" ? "user" : "environment";

    await startCamera();
  });

document.getElementById("filter")
  .addEventListener("change", event => {
    video.style.filter = event.target.value;
  });

zoomControl.addEventListener("input", async () => {
  if (!stream) return;

  try {
    await stream.getVideoTracks()[0].applyConstraints({
      advanced: [{ zoom: Number(zoomControl.value) }]
    });
  } catch (error) {
    console.log("Zoom no disponible", error);
  }
});

flashButton.addEventListener("click", async () => {
  if (!stream) return;

  const track = stream.getVideoTracks()[0];
  const capabilities = track.getCapabilities?.() || {};

  if (!capabilities.torch) {
    setStatus("FLASH NO COMPATIBLE");
    return;
  }

  try {
    const settings = track.getSettings();
    await track.applyConstraints({
      advanced: [{ torch: !settings.torch }]
    });
    setStatus("FLASH ACTUALIZADO");
  } catch (error) {
    setStatus("FLASH NO DISPONIBLE");
  }
});

photoButton.addEventListener("click", () => {
  if (!stream || !video.videoWidth) {
    setStatus("ENCIENDE LA CÁMARA PRIMERO");
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  context.filter = document.getElementById("filter").value;
  context.drawImage(video, 0, 0);

  canvas.toBlob(blob => {
    if (!blob) {
      setStatus("ERROR AL CAPTURAR");
      return;
    }

    window.dispatchEvent(
      new CustomEvent("ny-photo", {
        detail: blob
      })
    );

    setStatus("FOTOGRAFÍA CAPTURADA");
  }, "image/jpeg", 0.95);
});

recordButton.addEventListener("click", () => {
  if (!stream) {
    setStatus("ENCIENDE LA CÁMARA PRIMERO");
    return;
  }

  if (recording) {
    recorder.stop();
    return;
  }

  const types = [
    "video/webm;codecs=vp8",
    "video/webm"
  ];

  const mimeType = types.find(type =>
    MediaRecorder.isTypeSupported(type)
  );

  if (!mimeType) {
    setStatus("FORMATO DE VÍDEO NO COMPATIBLE");
    return;
  }

  recordedChunks = [];
  recorder = new MediaRecorder(stream, { mimeType });

  recorder.ondataavailable = event => {
    if (event.data.size > 0) {
      recordedChunks.push(event.data);
    }
  };

  recorder.onstop = () => {
    const blob = new Blob(recordedChunks, {
      type: mimeType
    });

    window.dispatchEvent(
      new CustomEvent("ny-video", {
        detail: blob
      })
    );

    recording = false;
    recordButton.textContent = "🎥 VÍDEO";
    setStatus("VÍDEO FINALIZADO");
  };

  recorder.start();
  recording = true;
  recordButton.textContent = "■ DETENER";
  setStatus("GRABANDO VÍDEO...");
});

