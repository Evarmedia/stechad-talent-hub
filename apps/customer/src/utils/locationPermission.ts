export type LocationPermissionStatus = "not_asked" | "granted" | "denied" | "unavailable";

export type BrowserLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

export type LocationPermissionResult = {
  status: LocationPermissionStatus;
  location?: BrowserLocation;
};

export const requestBrowserLocationPermission = async (): Promise<LocationPermissionResult> => {
  if (!navigator.geolocation) return { status: "unavailable" };

  let knownPermission: PermissionState | undefined;

  try {
    if (navigator.permissions?.query) {
      const permission = await navigator.permissions.query({ name: "geolocation" });
      knownPermission = permission.state;
      if (permission.state === "denied") return { status: "denied" };
    }
  } catch {
    // Some browsers expose geolocation without supporting permission queries.
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        status: "granted",
        location: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        },
      }),
      (error) => resolve({
        status: error.code === error.PERMISSION_DENIED
          ? "denied"
          : knownPermission === "granted"
            ? "granted"
            : "not_asked",
      }),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 },
    );
  });
};

// The position sent with a clock-in or clock-out, only while the person shares it. Sharing can be turned off while the
// browser is still looking, so it is checked again. A refusal is told apart from a device that finds nothing: Interval
// check-in turns away the first and accepts the second.
export const clockLocation = (shared: () => boolean) => new Promise<Partial<BrowserLocation> & { location_denied?: true }>((resolve) => {
  if (!shared() || !navigator.geolocation) return resolve({});
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve(shared() ? { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy } : {}),
    (error) => resolve(error?.code === 1 ? { location_denied: true } : {}),
    { enableHighAccuracy: true, timeout: 10000 });
});
