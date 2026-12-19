
const gallery = document.getElementById("gallery");

const DB_NAME = "NY_CAM_DATABASE";
const STORE_NAME = "media";

let mediaDB;

function openGalleryDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = event => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {
          keyPath: "id",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => {
      mediaDB = request.result;
      resolve();
    };

    request.onerror = () => reject(request.error);
  });
}

function saveMedia(blob, type) {
  return new Promise((resolve, reject) => {
    const transaction = mediaDB.transaction(
      STORE_NAME, "readwrite"
    );

    transaction.objectStore(STORE_NAME).add({
      blob,
      type,
      date: new Date().toISOString()
    });

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}

function getMedia() {
  return new Promise((resolve, reject) => {
    const transaction = mediaDB.transaction(
      STORE_NAME, "readonly"
    );

    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deleteMedia(id) {
  return new Promise((resolve, reject) => {
    const transaction = mediaDB.transaction(
      STORE_NAME, "readwrite"
    );

    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}

async function renderGallery() {
  const items = await getMedia();

  gallery.innerHTML = "";

  if (!items.length) {
    gallery.textContent = "Todavía no hay capturas.";
    return;
  }

  items.reverse().forEach(item => {
    const card = document.createElement("div");
    card.className = "gallery-item";

    const url = URL.createObjectURL(item.blob);

    const preview = document.createElement(
      item.type === "photo" ? "img" : "video"
    );

    preview.src = url;

    if (item.type === "video") {
      preview.controls = true;
      preview.playsInline = true;
    }

    const download = document.createElement("button");
    download.textContent = "DESCARGAR";

    download.onclick = () => {
      const link = document.createElement("a");
      link.href = url;
      link.download = item.type === "photo"
        ? "NY_CAM_FOTO.jpg"
        : "NY_CAM_VIDEO.webm";
      link.click();
    };

    const remove = document.createElement("button");
    remove.textContent = "ELIMINAR";

    remove.onclick = async () => {
      if (confirm("¿Eliminar este archivo?")) {
        await deleteMedia(item.id);
        renderGallery();
      }
    };

    card.append(preview, download, remove);
    gallery.appendChild(card);
  });
}

window.addEventListener("ny-photo", async event => {
  await saveMedia(event.detail, "photo");
  await renderGallery();
});

window.addEventListener("ny-video", async event => {
  await saveMedia(event.detail, "video");
  await renderGallery();
});

async function initializeGallery() {
  try {
    await openGalleryDB();
    await renderGallery();
  } catch (error) {
    gallery.textContent = "Error al iniciar la galería.";
    console.error(error);
  }
}

initializeGallery();

