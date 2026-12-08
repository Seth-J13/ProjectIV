<script setup>
import { onMounted, onUnmounted, ref, computed } from "vue";
import { useRoute } from "vue-router";
import MenuBar from "./components/MenuBar.vue";

const route = useRoute();
const showMenu = computed(() => route.name !== "login");
const snackbar = ref(false);

function onLoginSuccess() {
  snackbar.value = true;
}

onMounted(() => {
  window.addEventListener("login-successful", onLoginSuccess);
});

onUnmounted(() => {
  window.removeEventListener("login-successful", onLoginSuccess);
});
</script>

<template>
  <v-app>
    <MenuBar v-if="showMenu" />
    <v-main>
      <router-view />
    </v-main>
    <v-snackbar v-model="snackbar" color="success" :timeout="3000">Login successful!</v-snackbar>
  </v-app>
</template>

<style>
/* OC Academic Edition — typography (see ui-style-system.mdc) */
.v-application {
  font-family: Inter, sans-serif !important;
  font-size: 16px;
  font-weight: 400;
}

.v-application :is(h1, h2, h3, h4, h5, h6) {
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
}

/* Primary labeled CTAs — shared size for peer buttons */
.v-btn.oc-cta {
  font-size: 0.875rem !important;
  font-weight: 500;
  letter-spacing: 0.01em;
  text-transform: none;
}

/* Modal dim + blur — shared across v-dialog, native dialog, custom overlays.
   Vuetify applies opacity: var(--v-overlay-opacity) (0.32) on .v-overlay__scrim,
   which also fades backdrop-filter. Force opacity: 1 and put the dim in rgba. */
:root {
  --modal-scrim-bg: rgba(0, 0, 0, 0.32);
  --modal-scrim-blur: 6px;
  --modal-font-family: Inter, sans-serif;
  --modal-font-size: 16px;
  --modal-title-size: 1.25rem;
}

.v-overlay__scrim,
.modal-scrim,
.cloud-dialog-scrim {
  opacity: 1 !important;
  background: var(--modal-scrim-bg) !important;
  backdrop-filter: blur(var(--modal-scrim-blur));
  -webkit-backdrop-filter: blur(var(--modal-scrim-blur));
}

dialog::backdrop {
  background: var(--modal-scrim-bg);
  backdrop-filter: blur(var(--modal-scrim-blur));
  -webkit-backdrop-filter: blur(var(--modal-scrim-blur));
}

.v-table thead th,
.v-table tbody td {
  text-align: left;
}

.v-table thead th {
  color: rgb(var(--v-theme-primary));
}

.v-table .table-actions,
.v-table .table-image {
  text-align: center;
}

/* Tooltips: white text on maroon */
.v-tooltip > .v-overlay__content {
  background: rgb(var(--v-theme-primary)) !important;
  color: #ffffff !important;
}

/* Icon buttons: non-delete #48111c; delete actions stay maroon */
.v-application .v-btn.v-btn--icon:not(.icon-delete) {
  color: #48111c !important;
}

.v-application .v-btn.v-btn--icon.icon-delete {
  color: rgb(var(--v-theme-primary)) !important;
}

/* Modal typography — shared Inter scale across all dialog shells */
.v-dialog .v-card,
dialog .v-card,
.modal-card,
.note-form-card,
.note-dialog-card,
.cloud-dialog-card,
.image-overlay-card,
.image-overlay .v-card {
  font-family: var(--modal-font-family);
  font-size: var(--modal-font-size);
  font-weight: 400;
}

.v-dialog .v-card-title,
dialog .v-card-title,
.modal-card .v-card-title,
.note-form-card .v-card-title,
.note-dialog-card .v-card-title,
.image-overlay .v-card-title {
  font-family: var(--modal-font-family);
  font-size: var(--modal-title-size);
  font-weight: 700;
  line-height: 1.4;
}
</style>
