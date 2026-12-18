import { useState } from "react";
import { useLocation } from "react-router-dom";
import { currentUser } from "./lib/apiClient";
import { useMutation, useResource } from "./hooks/useApi";
import api from "./lib/apiClient";
import { LocationContext } from "./LocationContext";
import CityPicker from "./CityPicker";
import { requiresCustomerCity } from "./lib/locationPolicy";

export default function LocationSession({ children }) {
  useLocation();
  const account = currentUser();
  return <Provider key={account?.id ?? "guest"} signedIn={Boolean(localStorage.getItem("access_token"))}>{children}</Provider>;
}

function Provider({ children, signedIn }) {
  const route = useLocation();
  const profile = useResource(signedIn ? "/profile/" : null);
  const places = useResource("/locations/", { guest: true });
  const change = useMutation();
  const [selection, setSelection] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const saved = selection || profile.data || (signedIn ? currentUser() : null) || {};
  const customer = requiresCustomerCity(signedIn, currentUser());
  const province = saved.province || "", city = saved.city || "";
  const ready = !customer || Boolean(selection || profile.data || city);
  const required = customer && !city;
  const open = manualOpen || (required && !route.pathname.startsWith("/admin") && Boolean(profile.error || profile.data));
  function save(province, city) {
    change.run(async () => {
      const updated = signedIn ? (await api.patch("/profile/", { province, city })).data : { province, city };
      setSelection(updated);
      if (signedIn) localStorage.setItem("user", JSON.stringify({ ...currentUser(), ...updated }));
      setManualOpen(false);
      profile.refetch();
    });
  }
  return <LocationContext.Provider value={{ province, city, ready, required, open: () => setManualOpen(true) }}>
    {children}
    {open && <CityPicker key={`${province}/${city}`} province={province} city={city} places={places} busy={change.busy} error={change.error || profile.error} retryProfile={profile.refetch} canClose={!required} onClose={() => setManualOpen(false)} onSave={save} />}
  </LocationContext.Provider>;
}
