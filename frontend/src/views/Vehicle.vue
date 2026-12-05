<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import vehicleServices from "../services/vehicleServices.js";
import areaServices from "../services/areaServices.js";
import ImagesTooltip from "../components/ImagesTooltip.vue";
import ImagesContainer from "../components/ImagesContainer.vue";
import ImagesBox from "../components/ImagesBox.vue";

const FORM_ERROR = "An error occured processing your form.";
// The modal has no tire type field (spec); the API requires one when creating maintenance info.
const DEFAULT_TIRE_TYPE = "Unspecified";

const router = useRouter();

const vehicles = ref([]);
const areas = ref([]);
const fuels = ref([]);
const loading = ref(false);
const errorMessage = ref("");

const filters = ref(emptyFilters());

const showVehicleDialog = ref(false);
const isEditMode = ref(false);
const form = ref(emptyForm());
const formError = ref("");
const fieldErrors = ref({});
const saving = ref(false);
const vehicleImages = ref(null);
// unknown | checking | exists | missing — drives service-defaults disclosure
const maintenanceProfileStatus = ref("unknown");
let maintenanceLookupToken = 0;

const showConfirmMaintenanceInfo = ref(false);
const showConfirmFuelType = ref(false);
const needMaintenanceInfo = ref(false);
const needFuelType = ref(false);

const hoveredVin = ref(null);
const hoverX = ref(null);
const hoverTop = ref(null);
let hoverHideTimer;

function retainHover() {
  clearTimeout(hoverHideTimer);
}

function releaseHover() {
  clearTimeout(hoverHideTimer);
  hoverHideTimer = setTimeout(() => {
    hoveredVin.value = null;
  }, 300);
}

const currentYear = new Date().getFullYear();
const years = Array.from({ length: currentYear - 1899 }, (_, index) => currentYear - index);

function emptyFilters() {
  return {
    year: null,
    make: "",
    model: "",
    color: "",
    area_id: null,
    license: "",
    fromPurchaseDate: "",
    beforePurchaseDate: "",
  };
}

function emptyForm() {
  return {
    vin: "",
    vehicle_kind: "car",
    make: "",
    model: "",
    year: null,
    color: "",
    license_plate_num: "",
    area_id: null,
    purchased_date: "",
    tag_exp_month: "",
    fuel_type: "",
    fuel_capacity: null,
    recommended_tire_psi: null,
    most_recent_dest_id: null,
    available: 1,
    mileage: null,
  };
}

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function dateOnly(value) {
  return value ? String(value).slice(0, 10) : "";
}

function contains(value, search) {
  return String(value ?? "")
    .toLowerCase()
    .includes(String(search ?? "").trim().toLowerCase());
}

function distinct(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b)));
}

const makes = computed(() => distinct(vehicles.value.map((vehicle) => vehicle.make)));
const models = computed(() => distinct(vehicles.value.map((vehicle) => vehicle.model)));
const fuelNames = computed(() => fuels.value.map((fuel) => fuel.fuel_type));
const areaOptions = computed(() =>
  areas.value
    .filter((area) => area?.id != null)
    .map((area) => {
      const id = String(area.id);
      const name = String(area.name ?? "").trim();
      return { id, label: name ? `${name} (${id})` : id };
    })
);

const selectedArea = computed(() => {
  const id = resolveAreaId(form.value.area_id);

  if (id == null) {
    return null;
  }

  return areas.value.find((area) => Number(area.id) === id) ?? null;
});

const filteredVehicles = computed(() => {
  const f = filters.value;
  return vehicles.value.filter((vehicle) => {
    const purchased = dateOnly(vehicle.purchased_date);
    return (
      (!f.year || vehicle.year === f.year) &&
      contains(vehicle.make, f.make) &&
      contains(vehicle.model, f.model) &&
      contains(vehicle.color, f.color) &&
      (!f.area_id || vehicle.area_id === f.area_id) &&
      contains(vehicle.license_plate_num, f.license) &&
      (!f.fromPurchaseDate || purchased >= f.fromPurchaseDate) &&
      (!f.beforePurchaseDate || purchased <= f.beforePurchaseDate)
    );
  });
});

function areaName(vehicle) {
  return vehicle.area?.name ?? areas.value.find((area) => area.id === vehicle.area_id)?.name ?? "";
}

function apiMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

async function loadVehicles() {
  loading.value = true;

  try {
    const response = await vehicleServices.getVehicles();
    vehicles.value = response.data.vehicles ?? [];
  } catch (error) {
    errorMessage.value = apiMessage(error, "Could not load vehicles.");
    vehicles.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadAreas() {
  try {
    const response = await areaServices.getAreas();
    areas.value = response.data;
  } catch (error) {
    errorMessage.value = apiMessage(error, "Could not load areas.");
  }
}

async function loadFuels() {
  try {
    const response = await vehicleServices.getFuels();
    fuels.value = response.data;
  } catch (error) {
    errorMessage.value = apiMessage(error, "Could not load fuel types.");
  }
}

function openAdd() {
  isEditMode.value = false;
  form.value = emptyForm();
  formError.value = "";
  fieldErrors.value = {};
  maintenanceProfileStatus.value = "unknown";
  showVehicleDialog.value = true;
}

function openEdit(vehicle) {
  isEditMode.value = true;
  form.value = {
    ...emptyForm(),
    vin: vehicle.vin,
    vehicle_kind: vehicle.vehicle_kind === "equipment" ? "equipment" : "car",
    make: vehicle.make ?? "",
    model: vehicle.model ?? "",
    year: vehicle.year,
    color: vehicle.color ?? "",
    license_plate_num: vehicle.license_plate_num ?? "",
    area_id:
      vehicle.area_id == null || vehicle.area_id === "" ? null : String(vehicle.area_id),
    purchased_date: dateOnly(vehicle.purchased_date),
    tag_exp_month: dateOnly(vehicle.tag_exp_month),
    most_recent_dest_id: vehicle.most_recent_dest_id ?? null,
    available: vehicle.available ?? 1,
    mileage: vehicle.mileage ?? null,
  };
  formError.value = "";
  fieldErrors.value = {};
  maintenanceProfileStatus.value = "unknown";
  showVehicleDialog.value = true;
}

const isEquipment = computed(() => form.value.vehicle_kind === "equipment");

function onVinInput(value) {
  // Digits only, hard-capped at 17 so the counter shows how many are left.
  form.value.vin = String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, 17);
  if (fieldErrors.value.vin) {
    const next = { ...fieldErrors.value };
    delete next.vin;
    fieldErrors.value = next;
  }
}

function displayMake(vehicle) {
  const make = String(vehicle.make ?? "").trim();
  if (make) {
    return make;
  }
  return vehicle.vehicle_kind === "equipment" ? "Equipment" : "";
}

function displayModel(vehicle) {
  const model = String(vehicle.model ?? "").trim();
  if (model) {
    return model;
  }
  return vehicle.vehicle_kind === "equipment" ? vehicle.vin : "";
}

/** Make/model/year used for maintenance-info lookup and create. */
function maintenanceKeys() {
  const f = form.value;
  return {
    make: String(f.make ?? "").trim(),
    model: String(f.model ?? "").trim(),
    year: Number(f.year),
  };
}

function closeAllDialogs() {
  showVehicleDialog.value = false;
  showConfirmMaintenanceInfo.value = false;
  showConfirmFuelType.value = false;
  needMaintenanceInfo.value = false;
  needFuelType.value = false;
}

function cancelConfirm() {
  showConfirmMaintenanceInfo.value = false;
  showConfirmFuelType.value = false;
  needMaintenanceInfo.value = false;
  needFuelType.value = false;
}

function selectedAreaId(value) {
  if (value && typeof value === "object") {
    return value.id ?? "";
  }

  return value ?? "";
}

function resolveAreaId(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : null;
  }

  const raw = String(selectedAreaId(value) ?? "").trim();
  if (!raw) {
    return null;
  }

  const byName = areas.value.find(
    (area) => String(area.name).trim().toLowerCase() === raw.toLowerCase()
  );
  if (byName) {
    const id = Number(byName.id);
    return Number.isInteger(id) ? id : null;
  }

  const numeric = Number(raw);
  return Number.isInteger(numeric) && String(numeric) === raw ? numeric : null;
}

function collectBaseFieldErrors() {
  const f = form.value;
  const errors = {};
  const make = String(f.make ?? "").trim();
  const model = String(f.model ?? "").trim();
  const license = String(f.license_plate_num ?? "").trim();
  const color = String(f.color ?? "").trim();
  const year = Number(f.year);
  const equipment = f.vehicle_kind === "equipment";

  if (!isEditMode.value) {
    const vin = String(f.vin ?? "").trim();
    if (!vin) {
      errors.vin = "VIN is required (17 digits).";
    } else if (vin.length < 17) {
      errors.vin = `VIN needs 17 digits (currently ${vin.length}).`;
    } else if (vin.length > 17 || !/^\d{17}$/.test(vin)) {
      errors.vin = "VIN must be exactly 17 digits (numbers only).";
    }
  }

  if (!make) {
    errors.make = "Make is required.";
  } else if (make.length > 30) {
    errors.make = "Make must be 30 characters or fewer.";
  }
  if (!model) {
    errors.model = "Model is required.";
  } else if (model.length > 65) {
    errors.model = "Model must be 65 characters or fewer.";
  }

  if (!Number.isInteger(year) || year < 1900 || year > currentYear) {
    errors.year = "Select a year between 1900 and today.";
  }

  if (resolveAreaId(f.area_id) == null) {
    errors.area_id = "Area is required.";
  }

  if (!f.purchased_date) {
    errors.purchased_date = "Purchase date is required.";
  } else if (f.purchased_date > today()) {
    errors.purchased_date = "Purchase date cannot be in the future.";
  }

  if (!equipment && !f.tag_exp_month) {
    errors.tag_exp_month = "Tag expiration is required.";
  }

  if (license.length > 8) {
    errors.license_plate_num = "License must be 8 characters or fewer.";
  }

  if (color.length > 20) {
    errors.color = "Color must be 20 characters or fewer.";
  }

  return errors;
}

function collectMaintenanceFieldErrors() {
  const f = form.value;
  const errors = {};
  const fuelCapacity = Number(f.fuel_capacity);
  const tirePsi = Number(f.recommended_tire_psi);

  if (!String(f.fuel_type ?? "").trim()) {
    errors.fuel_type = "Fuel type is required for a new maintenance profile.";
  }
  if (!Number.isFinite(fuelCapacity) || fuelCapacity < 0) {
    errors.fuel_capacity = "Fuel capacity must be zero or greater.";
  }
  if (!Number.isFinite(tirePsi) || tirePsi < 0 || tirePsi > 300) {
    errors.recommended_tire_psi = "Tire PSI must be between 0 and 300.";
  }

  return errors;
}

function isBaseFormValid() {
  return Object.keys(collectBaseFieldErrors()).length === 0;
}

function isMaintenanceInfoFormValid() {
  return Object.keys(collectMaintenanceFieldErrors()).length === 0;
}

function applyFieldErrors(errors) {
  fieldErrors.value = errors;
  formError.value = FORM_ERROR;
}

function findFuel(name) {
  const wanted = String(name ?? "").trim().toLowerCase();
  return fuels.value.find((fuel) => String(fuel.fuel_type).toLowerCase() === wanted);
}

async function maintenanceInfoExists() {
  const { make, model, year } = maintenanceKeys();

  if (!make || !model || !Number.isInteger(year)) {
    return false;
  }

  try {
    await vehicleServices.getMaintenanceInfo(make, model, year);
    return true;
  } catch (error) {
    if (error.response?.status === 404) {
      return false;
    }
    throw error;
  }
}

async function refreshMaintenanceProfileStatus() {
  const token = ++maintenanceLookupToken;
  const { make, model, year } = maintenanceKeys();

  if (!make || !model || !Number.isInteger(year) || year < 1900) {
    maintenanceProfileStatus.value = "unknown";
    return;
  }

  maintenanceProfileStatus.value = "checking";

  try {
    const exists = await maintenanceInfoExists();
    if (token !== maintenanceLookupToken) {
      return;
    }
    maintenanceProfileStatus.value = exists ? "exists" : "missing";
  } catch {
    if (token !== maintenanceLookupToken) {
      return;
    }
    maintenanceProfileStatus.value = "unknown";
  }
}

function vehiclePayload() {
  const f = form.value;
  const make = String(f.make ?? "").trim();
  const model = String(f.model ?? "").trim();
  return {
    vin: String(f.vin).trim(),
    vehicle_kind: f.vehicle_kind === "equipment" ? "equipment" : "car",
    make: make || null,
    model: model || null,
    year: Number(f.year),
    purchased_date: f.purchased_date,
    color: String(f.color ?? "").trim() || null,
    license_plate_num: String(f.license_plate_num ?? "").trim() || null,
    tag_exp_month: f.tag_exp_month || null,
    area_id: resolveAreaId(f.area_id),
    most_recent_dest_id: f.most_recent_dest_id,
    available: f.available,
    mileage: f.mileage,
  };
}

function mapServerErrorToFields(message) {
  const text = String(message ?? "");
  const errors = {};
  if (/license/i.test(text)) {
    errors.license_plate_num = text;
  } else if (/^vin\b/i.test(text) || /vin is required/i.test(text) || /17 numbers/i.test(text)) {
    errors.vin = text;
  } else if (/^make\b/i.test(text)) {
    errors.make = text;
  } else if (/^model\b/i.test(text)) {
    errors.model = text;
  } else if (/^year\b/i.test(text) || /Select a year/i.test(text)) {
    errors.year = text;
  } else if (/purchased_date/i.test(text)) {
    errors.purchased_date = text;
  } else if (/tag_exp/i.test(text)) {
    errors.tag_exp_month = text;
  } else if (/area_id/i.test(text)) {
    errors.area_id = text;
  }
  return errors;
}

async function submitVehicle() {
  const baseErrors = collectBaseFieldErrors();
  if (Object.keys(baseErrors).length) {
    applyFieldErrors(baseErrors);
    return;
  }

  formError.value = "";
  fieldErrors.value = {};
  saving.value = true;
  errorMessage.value = "";

  try {
    const infoMissing = !(await maintenanceInfoExists());
    maintenanceProfileStatus.value = infoMissing ? "missing" : "exists";

    if (infoMissing) {
      const serviceErrors = collectMaintenanceFieldErrors();
      if (Object.keys(serviceErrors).length) {
        applyFieldErrors(serviceErrors);
        return;
      }
    }

    const fuelName = String(form.value.fuel_type ?? "").trim();
    const fuelMissing = !!fuelName && !findFuel(fuelName);

    if (!infoMissing && !fuelMissing) {
      await saveVehicle();
      return;
    }

    needMaintenanceInfo.value = infoMissing;
    needFuelType.value = fuelMissing;
    showConfirmMaintenanceInfo.value = infoMissing;
    // Opened last so it stacks above the maintenance info confirmation.
    showConfirmFuelType.value = fuelMissing;
  } catch (error) {
    const message = apiMessage(error, "Could not save vehicle.");
    if (error.response?.status === 400) {
      fieldErrors.value = mapServerErrorToFields(message);
      formError.value = message;
      return;
    }
    errorMessage.value = message;
    closeAllDialogs();
  } finally {
    saving.value = false;
  }
}

async function saveVehicle() {
  const payload = vehiclePayload();

  try {
    if (isEditMode.value) {
      await vehicleServices.updateVehicle(payload.vin, payload);
    } else {
      await vehicleServices.createVehicle(payload);
    }

    await vehicleImages.value?.commit(payload.vin);
    closeAllDialogs();
    await loadVehicles();
  } catch (error) {
    const status = error.response?.status;
    const message = apiMessage(error, "Could not save vehicle.");
    // Keep the dialog open for fixable 400s; 409 conflicts still close (Feature 4 Gherkin).
    if (status === 400) {
      const mapped = mapServerErrorToFields(message);
      fieldErrors.value = mapped;
      formError.value = message;
      showVehicleDialog.value = true;
      return;
    }
    throw error;
  }
}

async function createAndSave() {
  const fuelName = String(form.value.fuel_type ?? "").trim();
  const needInfo = needMaintenanceInfo.value;
  const needFuel = needFuelType.value;

  showConfirmMaintenanceInfo.value = false;
  showConfirmFuelType.value = false;
  saving.value = true;
  errorMessage.value = "";

  try {
    let fuel = findFuel(fuelName);

    if (needFuel) {
      const response = await vehicleServices.createFuel({ fuel_type: fuelName });
      fuel = { fuel_id: response.data.fuel_id, fuel_type: fuelName };
      fuels.value = [...fuels.value, fuel];
    }

    if (needInfo) {
      const keys = maintenanceKeys();
      await vehicleServices.createMaintenanceInfo({
        make: keys.make,
        model: keys.model,
        year: keys.year,
        fuel_type_id: fuel?.fuel_id,
        fuel_capacity: Number(form.value.fuel_capacity),
        recommended_tire_psi: Number(form.value.recommended_tire_psi),
        tire_type: DEFAULT_TIRE_TYPE,
      });
    }

    await saveVehicle();
  } catch (error) {
    const message = apiMessage(error, "Could not save vehicle.");
    if (error.response?.status === 400 && showVehicleDialog.value) {
      fieldErrors.value = mapServerErrorToFields(message);
      formError.value = message;
      return;
    }
    errorMessage.value = message;
    closeAllDialogs();
  } finally {
    saving.value = false;
  }
}

async function confirmMaintenanceInfo() {
  await createAndSave();
}

async function confirmFuelType() {
  if (showConfirmMaintenanceInfo.value) {
    // Maintenance info confirmation is still pending behind this modal.
    showConfirmFuelType.value = false;
    return;
  }

  await createAndSave();
}

async function removeVehicle(vehicle) {
  errorMessage.value = "";

  try {
    await vehicleServices.deleteVehicle(vehicle.vin);
    await loadVehicles();
  } catch (error) {
    errorMessage.value = apiMessage(error, "Could not delete vehicle.");
  }
}

function hoverVehicle(event, vehicle) {
  retainHover();
  hoveredVin.value = vehicle.vin;
  hoverX.value = event.clientX;
  hoverTop.value = event.currentTarget.getBoundingClientRect().top;
}

function moveVehicleHover(event) {
  hoverX.value = event.clientX;
}

function openMaintenance(vehicle) {
  return router.push({ name: "maintenance", params: { vin: vehicle.vin } });
}

onBeforeUnmount(() => {
  clearTimeout(hoverHideTimer);
});

watch(showVehicleDialog, (open) => {
  if (open) {
    loadAreas();
  }
});

watch(
  () => form.value.area_id,
  (value) => {
    if (value == null || value === "") {
      return;
    }

    const id = String(selectedAreaId(value)).trim();

    if (id && value !== id) {
      form.value.area_id = id;
    }
  }
);

watch(
  () => [
    form.value.vehicle_kind,
    form.value.make,
    form.value.model,
    form.value.year,
    form.value.vin,
  ],
  () => {
    refreshMaintenanceProfileStatus();
  }
);

const showServiceDefaults = computed(
  () =>
    maintenanceProfileStatus.value === "missing" ||
    maintenanceProfileStatus.value === "checking" ||
    !!String(form.value.fuel_type ?? "").trim() ||
    form.value.fuel_capacity != null ||
    form.value.recommended_tire_psi != null
);

onMounted(() => {
  loadVehicles();
  loadFuels();
});
</script>

<template>
  <v-container class="py-10">
    <v-row align="center" class="mb-4">
      <v-col>
        <h1 class="text-h4">Vehicle Management</h1>
      </v-col>
      <v-col cols="auto">
        <v-btn color="primary" variant="elevated" class="oc-cta" type="button" @click="openAdd">
          + New Vehicle
        </v-btn>
      </v-col>
    </v-row>

    <v-alert v-if="errorMessage" type="error" class="mb-4">{{ errorMessage }}</v-alert>

    <v-row>
      <v-col cols="12" md="3">
        <v-select v-model="filters.year" :items="years" label="Year" clearable />
      </v-col>
      <v-col cols="12" md="3">
        <v-combobox v-model="filters.make" :items="makes" label="Make" clearable />
      </v-col>
      <v-col cols="12" md="3">
        <v-combobox v-model="filters.model" :items="models" label="Model" clearable />
      </v-col>
      <v-col cols="12" md="3">
        <v-text-field v-model="filters.color" label="Color" clearable />
      </v-col>
      <v-col cols="12" md="3">
        <v-select
          v-model="filters.area_id"
          :items="areas"
          item-title="name"
          item-value="id"
          label="Area"
          clearable
        />
      </v-col>
      <v-col cols="12" md="3">
        <v-text-field v-model="filters.license" label="License" clearable />
      </v-col>
      <v-col cols="12" md="3">
        <v-text-field v-model="filters.fromPurchaseDate" type="date" label="From Purchase Date" />
      </v-col>
      <v-col cols="12" md="3">
        <v-text-field
          v-model="filters.beforePurchaseDate"
          type="date"
          label="Before Purchase Date"
        />
      </v-col>
    </v-row>

    <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />
    <v-alert v-if="!loading && vehicles.length === 0" type="info" class="mb-4">
      No vehicles to display
    </v-alert>

    <v-card rounded="lg" elevation="2">
      <v-table density="comfortable">
        <thead>
          <tr>
            <th>License</th>
            <th>Make</th>
            <th>Model</th>
            <th>Year</th>
            <th>Purchase Date</th>
            <th>Color</th>
            <th>Area</th>
            <th class="table-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="vehicle in filteredVehicles"
            :key="vehicle.vin"
            @mouseenter="hoverVehicle($event, vehicle)"
            @mousemove="moveVehicleHover"
            @mouseleave="releaseHover"
          >
            <td>{{ vehicle.license_plate_num || "No License Plate" }}</td>
            <td>{{ displayMake(vehicle) }}</td>
            <td>{{ displayModel(vehicle) }}</td>
            <td>{{ vehicle.year }}</td>
            <td>{{ dateOnly(vehicle.purchased_date) }}</td>
            <td>{{ vehicle.color || "No Color" }}</td>
            <td>{{ areaName(vehicle) }}</td>
            <td class="table-actions">
              <v-tooltip text="Maintenance" location="top">
                <template #activator="{ props }">
                  <v-btn
                    v-bind="props"
                    icon="mdi-wrench"
                    size="small"
                    variant="text"
                    type="button"
                    aria-label="Maintenance"
                    @click="openMaintenance(vehicle)"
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
                    @click="openEdit(vehicle)"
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
                    @click="removeVehicle(vehicle)"
                  />
                </template>
              </v-tooltip>
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>

    <ImagesTooltip
      v-if="hoveredVin"
      active
      type="vehicle"
      :parent-id="hoveredVin"
      :pointer-x="hoverX"
      :anchor-top="hoverTop"
      @keep="retainHover"
      @release="releaseHover"
    />

    <v-dialog v-model="showVehicleDialog" max-width="720">
      <v-card v-if="showVehicleDialog" id="vehicle-dialog" class="vehicle-dialog-card">
        <v-card-item>
          <v-card-title>{{ isEditMode ? "Edit Vehicle" : "Add Vehicle" }}</v-card-title>
        </v-card-item>
        <v-card-text>
          <v-alert v-if="formError" type="error" class="mb-4">{{ formError }}</v-alert>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2">Vehicle type</p>
          <v-row class="mb-2">
            <v-col cols="12">
              <v-btn-toggle
                v-model="form.vehicle_kind"
                class="vehicle-kind-toggle"
                mandatory
                color="primary"
                density="comfortable"
                variant="outlined"
              >
                <v-btn value="car" type="button" rounded="lg">Car</v-btn>
                <v-btn value="equipment" type="button" rounded="lg">Utility Vehicles</v-btn>
              </v-btn-toggle>
              <p class="text-caption text-medium-emphasis mt-2 mb-0">
                License plate and tag expiration may be left blank for utility vehicles.
              </p>
            </v-col>
          </v-row>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2">Identity</p>
          <p class="text-caption text-medium-emphasis mb-2">
            VIN cannot change after create. Year and area are always required.
          </p>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                :model-value="form.vin"
                label="VIN"
                :disabled="isEditMode"
                :required="!isEditMode"
                inputmode="numeric"
                maxlength="17"
                counter="17"
                :error-messages="fieldErrors.vin || []"
                hint="Numbers only — exactly 17 digits"
                persistent-hint
                @update:model-value="onVinInput"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-select
                v-model="form.year"
                :items="years"
                label="Year"
                required
                :error-messages="fieldErrors.year || []"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-combobox
                v-model="form.make"
                :items="makes"
                label="Make"
                required
                :error-messages="fieldErrors.make || []"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-combobox
                v-model="form.model"
                :items="models"
                label="Model"
                required
                :error-messages="fieldErrors.model || []"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-combobox
                v-model="form.area_id"
                :items="areaOptions"
                item-title="id"
                item-value="id"
                :return-object="false"
                :filter-keys="['raw.label', 'id']"
                clearable
                label="Area"
                required
                :error-messages="fieldErrors.area_id || []"
              >
                <template #item="{ item, props: itemProps }">
                  <v-list-item v-bind="itemProps" :title="item.label" />
                </template>
              </v-combobox>
            </v-col>
          </v-row>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2 mt-4">Registration</p>
          <p class="text-caption text-medium-emphasis mb-2">
            License plate may be left blank. Tag expiration is required for cars and trucks.
          </p>
          <v-row>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.license_plate_num"
                label="License"
                :error-messages="fieldErrors.license_plate_num || []"
                hint="Optional"
                persistent-hint
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.tag_exp_month"
                type="date"
                label="Tag Expiration Month"
                :required="!isEquipment"
                :error-messages="fieldErrors.tag_exp_month || []"
                :hint="isEquipment ? 'Optional for equipment' : ''"
                :persistent-hint="isEquipment"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.purchased_date"
                type="date"
                label="Purchase Date"
                :max="today()"
                required
                :error-messages="fieldErrors.purchased_date || []"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model="form.color"
                label="Color"
                :error-messages="fieldErrors.color || []"
              />
            </v-col>
          </v-row>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2 mt-4">Service defaults</p>
          <v-alert
            v-if="maintenanceProfileStatus === 'missing'"
            type="info"
            density="compact"
            class="mb-3"
          >
            No maintenance profile for this make/model/year yet — fuel type, capacity, and tire PSI
            are required to create one.
          </v-alert>
          <v-alert
            v-else-if="maintenanceProfileStatus === 'exists'"
            type="success"
            density="compact"
            class="mb-3"
          >
            A maintenance profile already exists for this make/model/year.
          </v-alert>
          <v-row v-show="showServiceDefaults || maintenanceProfileStatus !== 'exists'">
            <v-col cols="12" md="6">
              <v-combobox
                v-model="form.fuel_type"
                :items="fuelNames"
                label="Fuel Type"
                :required="maintenanceProfileStatus === 'missing'"
                :error-messages="fieldErrors.fuel_type || []"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field
                v-model.number="form.fuel_capacity"
                type="number"
                min="0"
                label="Fuel Capacity"
                :required="maintenanceProfileStatus === 'missing'"
                :error-messages="fieldErrors.fuel_capacity || []"
              />
            </v-col>
            <v-col cols="12" md="6">
              <v-number-input
                v-model="form.recommended_tire_psi"
                :min="0"
                :max="300"
                :step="1"
                :precision="2"
                control-variant="stacked"
                label="Recommended Tire PSI"
                :required="maintenanceProfileStatus === 'missing'"
                :error-messages="fieldErrors.recommended_tire_psi || []"
              />
            </v-col>
          </v-row>

          <p class="text-subtitle-2 text-primary font-weight-bold mb-2 mt-4">Images</p>
          <div class="form-images">
            <ImagesBox v-if="selectedArea" class="area-logo" :logo="selectedArea.logo || ''" />
            <ImagesContainer
              ref="vehicleImages"
              class="vehicle-images"
              defer
              type="vehicle"
              :parent-id="String(form.vin || '').trim() || null"
              heading="Vehicle Images"
            />
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="primary" variant="text" type="button" @click="showVehicleDialog = false">
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            class="oc-cta"
            type="button"
            :loading="saving"
            @click="submitVehicle"
          >
            {{ isEditMode ? "Save" : "Add" }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="showConfirmMaintenanceInfo" max-width="480">
      <v-card id="confirm-maintenance-info">
        <v-card-item>
          <v-card-title>Confirm Add New Maintenance Info?</v-card-title>
        </v-card-item>
        <v-card-text>
          Do you want to create a new maintenance info of {{ maintenanceKeys().make }},
          {{ maintenanceKeys().model }}, and {{ form.year }}?
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="primary" variant="text" type="button" @click="cancelConfirm">
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            class="oc-cta"
            type="button"
            @click="confirmMaintenanceInfo"
          >
            Confirm
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog v-model="showConfirmFuelType" max-width="480">
      <v-card id="confirm-fuel-type">
        <v-card-item>
          <v-card-title>Confirm Add New Fuel Type?</v-card-title>
        </v-card-item>
        <v-card-text>
          Do you want to create a new fuel type of {{ form.fuel_type }}?
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="primary" variant="text" type="button" @click="cancelConfirm">
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            class="oc-cta"
            type="button"
            @click="confirmFuelType"
          >
            Confirm
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<style scoped>
.vehicle-kind-toggle {
  gap: 8px;
}

.vehicle-kind-toggle :deep(.v-btn) {
  border: 3px solid rgb(var(--v-theme-primary)) !important;
  background-color:rgba(0, 0, 0, 0) !important;
  color: rgb(var(--v-theme-primary)) !important;
  opacity: 1;
}

.vehicle-kind-toggle :deep(.v-btn .v-btn__overlay),
.vehicle-kind-toggle :deep(.v-btn .v-btn__underlay) {
  opacity: 0;
}

.vehicle-kind-toggle :deep(.v-btn.v-btn--active) {
  background-color: rgb(var(--v-theme-primary)) !important;
  color: rgb(var(--v-theme-on-primary)) !important;
}

.vehicle-dialog-card {
  min-height: 520px;
}

.form-images {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.area-logo {
  width: 220px;
  flex: 0 0 220px;
}

.vehicle-images {
  flex: 1 1 auto;
  min-width: 0;
}

.vehicle-image-preview {
  position: fixed;
  right: 16px;
  bottom: 16px;
  width: 200px;
  padding: 4px;
  z-index: 10;
}

.vehicle-image-preview img {
  display: block;
  width: 100%;
  border-radius: 4px;
}
</style>

<style>
.v-overlay-container,
.v-dialog > .v-overlay__content {
  contain: none;
}
</style>
