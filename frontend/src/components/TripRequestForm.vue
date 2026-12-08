<script setup>
import { computed, reactive, ref, watch } from "vue";
import ImagesBox from "./ImagesBox.vue";

const props = defineProps({
  form: { type: Object, required: true },
  vehicles: { type: Array, required: true },
  drivers: { type: Array, required: true },
  destinations: { type: Array, required: true },
  error: { type: String, default: "" },
});

const filters = reactive({ make: "", model: "", year: "" });
const vehicleOpen = ref(false);
const driverOpen = ref(false);
const destinationOpen = ref(false);

const filteredVehicles = computed(() =>
  props.vehicles.filter((item) => {
    const make = String(filters.make ?? "").trim().toLowerCase();
    const model = String(filters.model ?? "").trim().toLowerCase();
    const year = String(filters.year ?? "").trim().toLowerCase();

    return (
      (!make || String(item.make ?? "").toLowerCase().includes(make)) &&
      (!model || String(item.model ?? "").toLowerCase().includes(model)) &&
      (!year || String(item.year ?? "").toLowerCase().includes(year))
    );
  })
);

const selectedVehicle = computed(() =>
  props.vehicles.find((item) => String(item.vehicleId) === String(props.form.vehicleId))
);

function isAssignableDriver(item) {
  const status = String(item.license_status ?? "").trim().toLowerCase();
  const availability = String(item.availability ?? "").trim().toLowerCase();

  if (!status && !availability) {
    return true;
  }

  return status === "active" && (availability === "available" || availability === "on call");
}

const assignableDrivers = computed(() => props.drivers.filter(isAssignableDriver));

const selectedDriver = computed(() =>
  assignableDrivers.value.find((item) => item.driverId === props.form.driverId)
);

const selectedDestination = computed(() =>
  props.destinations.find((item) => item.destId === props.form.destId)
);

function applyVehicle(item) {
  filters.make = item?.make ?? "";
  filters.model = item?.model ?? "";
  filters.year = item?.year == null || item?.year === "" ? "" : String(item.year);
}

function vehicleLabelText(item) {
  return [item.license, item.make, item.model, item.year]
    .filter((part) => part != null && part !== "")
    .join(" ");
}

const selectedVehicleLabel = computed(() =>
  selectedVehicle.value ? vehicleLabelText(selectedVehicle.value) : ""
);

watch(selectedVehicle, (item) => {
  applyVehicle(item);
}, { immediate: true });

function pickVehicle(item) {
  props.form.vehicleId = String(item.vehicleId);
  applyVehicle(item);
  vehicleOpen.value = false;
}

function pickDriver(item) {
  props.form.driverId = item.driverId;
  driverOpen.value = false;
}

function pickDestination(item) {
  props.form.destId = item.destId;
  destinationOpen.value = false;
}
</script>

<template>
  <v-alert v-if="error" type="error" class="mb-4 flex-grow-0 flex-shrink-0">{{ error }}</v-alert>
  <v-row>
    <v-col cols="12" md="4">
      <v-text-field v-model="filters.make" label="Make" />
    </v-col>
    <v-col cols="12" md="4">
      <v-text-field v-model="filters.model" label="Model" />
    </v-col>
    <v-col cols="12" md="4">
      <v-text-field v-model="filters.year" label="Year" />
    </v-col>

    <v-col cols="12" md="6">
      <v-menu v-model="vehicleOpen" :close-on-content-click="true">
        <template #activator="{ props: menuProps }">
          <v-text-field
            v-bind="menuProps"
            :model-value="selectedVehicleLabel"
            label="Vehicle"
            readonly
          />
        </template>
        <v-list density="comfortable">
          <v-list-item
            v-for="item in filteredVehicles"
            :key="item.vehicleId"
            role="option"
            :title="vehicleLabelText(item)"
            @click="pickVehicle(item)"
          />
        </v-list>
      </v-menu>
    </v-col>

    <v-col cols="12" md="6">
      <v-menu v-model="driverOpen" :close-on-content-click="true">
        <template #activator="{ props: menuProps }">
          <v-text-field
            v-bind="menuProps"
            :model-value="selectedDriver ? selectedDriver.name : ''"
            label="Driver"
            readonly
          />
        </template>
        <v-list density="comfortable">
          <v-list-item
            v-for="item in assignableDrivers"
            :key="item.driverId"
            role="option"
            :title="item.name"
            @click="pickDriver(item)"
          />
        </v-list>
      </v-menu>
    </v-col>

    <v-col cols="12" md="6">
      <v-menu v-model="destinationOpen" :close-on-content-click="true">
        <template #activator="{ props: menuProps }">
          <v-text-field
            v-bind="menuProps"
            :model-value="selectedDestination ? selectedDestination.name : ''"
            label="Destination"
            readonly
          />
        </template>
        <v-list density="comfortable">
          <v-list-item
            v-for="item in destinations"
            :key="item.destId"
            role="option"
            :title="item.name"
            @click="pickDestination(item)"
          />
        </v-list>
      </v-menu>
    </v-col>

    <v-col cols="12" md="6">
      <v-text-field v-model="form.startDate" label="Start date" type="date" />
    </v-col>
    <v-col cols="12" md="6">
      <v-text-field v-model="form.startTime" label="Start time" type="time" />
    </v-col>
    <v-col cols="12" md="6">
      <v-text-field v-model="form.endDate" label="End date" type="date" />
    </v-col>
    <v-col cols="12" md="6">
      <v-text-field v-model="form.endTime" label="End time" type="time" />
    </v-col>
    <v-col cols="12" md="6">
      <v-text-field v-model="form.numPeople" label="Number of people" type="number" />
    </v-col>
    <v-col v-if="form.vehicleId" cols="12">
      <ImagesBox type="vehicle" :parent-id="form.vehicleId" />
    </v-col>
  </v-row>
</template>
