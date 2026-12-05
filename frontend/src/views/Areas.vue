<script>
import Utils from "../config/utils.js";

export default {
  beforeRouteEnter(to, from, next) {
    const user = Utils.getStore("user");

    if (!user) {
      next({ name: "login" });
      return;
    }

    if (user.role !== "admin") {
      next({ name: "landing" });
      return;
    }

    next();
  },
};
</script>

<script setup>
import { onBeforeUnmount, onMounted, ref, computed } from "vue";
import areaServices from "../services/areaServices.js";
import ImagesTooltip from "../components/ImagesTooltip.vue";
import ImagesContainer from "../components/ImagesContainer.vue";
import { fileToPngBase64, isAllowedImage, isTooLarge } from "../utils/imageFile.js";

const areas = ref([]);
const loading = ref(false);
const errorMessage = ref("");
const createOpen = ref(false);
const editOpen = ref(false);
const saving = ref(false);
const createError = ref("");
const editError = ref("");

function emptyForm() {
  return {
    id: null,
    name: "",
    noticeEmail: "",
    logo: "",
  };
}

const createForm = ref(emptyForm());
const editForm = ref(emptyForm());
const areaImages = ref(null);
const createImages = ref(null);
const createLogoInput = ref(null);
const editLogoInput = ref(null);
const pendingCreateImages = ref([]);
const detailsOpen = ref(false);
const detailsArea = ref(null);
const hoveredAreaId = ref(null);
const hoveredArea = computed(() => areas.value.find((area) => area.id === hoveredAreaId.value) ?? null);
const hoverX = ref(null);
const hoverTop = ref(null);
let hoverHideTimer;

function retainHover() {
  clearTimeout(hoverHideTimer);
}

function releaseHover() {
  clearTimeout(hoverHideTimer);
  hoverHideTimer = setTimeout(() => {
    hoveredAreaId.value = null;
  }, 300);
}

function payloadFrom(source) {
  const body = {
    name: source.name.trim(),
    noticeEmail: source.noticeEmail.trim(),
  };
  const logo = typeof source.logo === "string" ? source.logo.trim() : "";

  if (logo) {
    body.logo = logo;
  }

  return body;
}

function logoSrc(logo) {
  if (!logo) {
    return "";
  }

  return String(logo).startsWith("data:") ? String(logo) : `data:image/png;base64,${logo}`;
}

async function chooseLogo(event, form) {
  const file = event.target.files?.[0];
  event.target.value = "";

  if (!file) {
    return;
  }

  if (isTooLarge(file) || !isAllowedImage(file)) {
    const message = isTooLarge(file)
      ? "Images must be 25 megabytes or smaller."
      : "Use a png, jpg, tiff, avif, webp, or bmp image.";

    if (form === createForm.value) {
      createError.value = message;
    } else {
      editError.value = message;
    }
    return;
  }

  form.logo = await fileToPngBase64(file);
}

function incomplete(source) {
  return !source.name.trim() || !source.noticeEmail.trim();
}

async function loadAreas() {
  loading.value = true;
  errorMessage.value = "";

  try {
    const response = await areaServices.listAreas();
    areas.value = response.data ?? [];
  } catch (error) {
    errorMessage.value = error.response?.data?.message || "Unable to load areas.";
    areas.value = [];
  } finally {
    loading.value = false;
  }
}

function openCreate() {
  createForm.value = emptyForm();
  pendingCreateImages.value = [];
  createError.value = "";
  errorMessage.value = "";
  createOpen.value = true;
}

function hoverArea(event, area) {
  retainHover();
  hoveredAreaId.value = area.id;
  hoverX.value = event.clientX;
  hoverTop.value = event.currentTarget.getBoundingClientRect().top;
}

function moveAreaHover(event) {
  hoverX.value = event.clientX;
}

function openDetails(area) {
  detailsArea.value = area;
  detailsOpen.value = true;
}

function closeDetails() {
  detailsOpen.value = false;
}

function openArea(area) {
  editForm.value = {
    id: area.id,
    name: area.name,
    noticeEmail: area.noticeEmail,
    logo: area.logo || "",
  };
  editError.value = "";
  errorMessage.value = "";
  editOpen.value = true;
}

function closeCreate() {
  createOpen.value = false;
  createError.value = "";
}

function closeEdit() {
  editOpen.value = false;
  editError.value = "";
}

async function saveCreate() {
  if (incomplete(createForm.value)) {
    createError.value = "Area is incomplete!";
    return;
  }

  saving.value = true;
  createError.value = "";

  try {
    const response = await areaServices.createArea(payloadFrom(createForm.value));
    await createImages.value?.commit(response.data?.id);
    areas.value = [...areas.value, response.data].sort((left, right) =>
      left.name.localeCompare(right.name)
    );
    closeCreate();
  } catch (error) {
    createError.value = error.response?.data?.message || "Unable to create the area.";
  } finally {
    saving.value = false;
  }
}

async function saveEdit() {
  if (incomplete(editForm.value)) {
    editError.value = "Area is incomplete!";
    return;
  }

  saving.value = true;
  editError.value = "";

  try {
    const response = await areaServices.updateArea(editForm.value.id, payloadFrom(editForm.value));
    await areaImages.value?.commit(editForm.value.id);
    areas.value = areas.value
      .map((area) => (area.id === response.data.id ? response.data : area))
      .sort((left, right) => left.name.localeCompare(right.name));
    closeEdit();
  } catch (error) {
    editError.value = error.response?.data?.message || "Unable to update the area.";
  } finally {
    saving.value = false;
  }
}

async function deleteArea(area = editForm.value) {
  saving.value = true;
  editError.value = "";
  errorMessage.value = "";

  try {
    await areaServices.removeArea(area.id);
    areas.value = areas.value.filter((item) => item.id !== area.id);
    if (editForm.value.id === area.id) {
      closeEdit();
    }
  } catch (error) {
    const message = error.response?.data?.message || "Unable to delete the area.";
    if (editOpen.value && editForm.value.id === area.id) {
      editError.value = message;
    } else {
      errorMessage.value = message;
    }
  } finally {
    saving.value = false;
  }
}

onMounted(loadAreas);
onBeforeUnmount(() => {
  clearTimeout(hoverHideTimer);
});
</script>

<template>
  <v-container class="py-10">
    <v-row align="center" class="mb-4">
      <v-col>
        <h1 class="text-h4">Areas</h1>
      </v-col>
      <v-col cols="auto">
        <v-btn color="primary" variant="elevated" class="oc-cta" type="button" @click="openCreate">
          + New Area
        </v-btn>
      </v-col>
    </v-row>

    <v-alert v-if="errorMessage" type="error" class="mb-4">{{ errorMessage }}</v-alert>
    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />
    <v-alert v-if="!loading && areas.length === 0" type="info" class="mb-4">
      No areas to display
    </v-alert>

    <v-table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Notice email</th>
          <th class="table-actions">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="area in areas"
          :key="area.id"
          @mouseenter="hoverArea($event, area)"
          @mousemove="moveAreaHover"
          @mouseleave="releaseHover"
        >
          <td>{{ area.name }}</td>
          <td>{{ area.noticeEmail }}</td>
          <td class="table-actions">
            <v-tooltip text="Info" location="top">
              <template #activator="{ props }">
                <v-btn
                  v-bind="props"
                  icon="mdi-information-outline"
                  size="small"
                  variant="text"
                  type="button"
                  aria-label="Details"
                  @click="openDetails(area)"
                />
              </template>
            </v-tooltip>
            <v-tooltip text="Edit" location="top">
              <template #activator="{ props }">
                <v-btn
                  v-bind="props"
                  icon="mdi-pencil"
                  size="small"
                  variant="text"
                  type="button"
                  aria-label="Edit"
                  @click="openArea(area)"
                />
              </template>
            </v-tooltip>
            <v-tooltip text="Delete" location="top">
              <template #activator="{ props }">
                <v-btn
                  v-bind="props"
                  icon="mdi-delete"
                  class="icon-delete"
                  size="small"
                  variant="text"
                  type="button"
                  aria-label="Delete"
                  @click="deleteArea(area)"
                />
              </template>
            </v-tooltip>
          </td>
        </tr>
      </tbody>
    </v-table>

    <ImagesTooltip
      v-if="hoveredAreaId"
      active
      type="area"
      :parent-id="hoveredAreaId"
      :pointer-x="hoverX"
      :anchor-top="hoverTop"
      :logo="hoveredArea?.logo || ''"
      @keep="retainHover"
      @release="releaseHover"
    />

    <v-dialog v-model="detailsOpen" max-width="480">
      <v-card v-if="detailsOpen && detailsArea" id="area-details-dialog">
        <v-card-item>
          <v-card-title>{{ detailsArea.name }}</v-card-title>
        </v-card-item>
        <v-card-text>
          <p class="mb-2">{{ detailsArea.noticeEmail }}</p>
          <img v-if="detailsArea.logo" class="area-logo" :src="logoSrc(detailsArea.logo)" alt="Logo" />
          <ImagesContainer readonly type="area" :parent-id="detailsArea.id" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="secondary" variant="text" type="button" @click="closeDetails">Close</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="createOpen" max-width="720">
      <v-card v-if="createOpen" id="create-area-dialog">
        <v-card-item>
          <v-card-title>Create area</v-card-title>
        </v-card-item>
        <v-card-text>
          <v-alert v-if="createError" type="error" class="mb-4">{{ createError }}</v-alert>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2">Area</p>
          <p class="text-caption text-medium-emphasis mb-2">Name and notice email are required.</p>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-model="createForm.name" label="Name" />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="createForm.noticeEmail" label="Notice email" />
            </v-col>
          </v-row>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2 mt-4">Images</p>
          <div class="form-images">
            <div class="area-logo">
              <img v-if="createForm.logo" :src="logoSrc(createForm.logo)" alt="Logo" />
              <input ref="createLogoInput" type="file" accept="image/*" hidden @change="chooseLogo($event, createForm)" />
              <v-btn color="primary" variant="outlined" type="button" @click="createLogoInput?.click()">
                Logo
              </v-btn>
            </div>
            <ImagesContainer
              ref="createImages"
              v-model="pendingCreateImages"
              class="area-images"
              defer
              type="area"
            />
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="primary" variant="text" class="oc-cta" type="button" @click="closeCreate">Cancel</v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            class="oc-cta"
            type="button"
            :loading="saving"
            @click="saveCreate"
          >
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="editOpen" max-width="720">
      <v-card v-if="editOpen" id="edit-area-dialog">
        <v-card-item>
          <v-card-title>Edit area</v-card-title>
        </v-card-item>
        <v-card-text>
          <v-alert v-if="editError" type="error" class="mb-4">{{ editError }}</v-alert>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2">Area</p>
          <p class="text-caption text-medium-emphasis mb-2">Name and notice email are required.</p>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field v-model="editForm.name" label="Name" />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="editForm.noticeEmail" label="Notice email" />
            </v-col>
          </v-row>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2 mt-4">Images</p>
          <div class="form-images">
            <div class="area-logo">
              <img v-if="editForm.logo" :src="logoSrc(editForm.logo)" alt="Logo" />
              <input ref="editLogoInput" type="file" accept="image/*" hidden @change="chooseLogo($event, editForm)" />
              <v-btn color="primary" variant="outlined" type="button" @click="editLogoInput?.click()">
                Logo
              </v-btn>
            </div>
            <ImagesContainer
              v-if="editForm.id"
              ref="areaImages"
              class="area-images"
              defer
              type="area"
              :parent-id="editForm.id"
            />
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="secondary" variant="text" type="button" @click="closeEdit">Cancel</v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            class="oc-cta"
            type="button"
            :loading="saving"
            @click="saveEdit"
          >
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<style scoped>
.form-images {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.area-logo {
  width: 220px;
  flex: 0 0 220px;
}

.area-logo img {
  display: block;
  width: 100%;
  height: 120px;
  object-fit: contain;
  margin-bottom: 8px;
}

.area-images {
  flex: 1 1 auto;
  min-width: 0;
}
</style>
