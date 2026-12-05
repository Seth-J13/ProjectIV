<script setup>
import { computed, reactive, ref, watch } from "vue";
import ImagesBox from "./ImagesBox.vue";

const props = defineProps({
  form: { type: Object, required: true },
  vehicles: { type: Array, required: true },
  error: { type: String, default: "" },
});

const filters = reactive({ make: "", model: "", year: "" });
const vehicleOpen = ref(false);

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
      <v-text-field v-model="form.startDate" label="Start date" type="date" />
    </v-col>
    <v-col cols="12" md="6">
      <v-text-field v-model="form.startTime" label="Start time" type="time" />
    </v-col>
    <v-col v-if="form.vehicleId" cols="12">
      <ImagesBox type="vehicle" :parent-id="form.vehicleId" />
    </v-col>
  </v-row>
</template>
