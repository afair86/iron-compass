type MeasurementBrowser = {
  [key: string]: unknown;
  gtag?: (...args: unknown[]) => void;
  document: Pick<Document, "cookie" | "getElementById">;
  location: Pick<Location, "hostname">;
  sessionStorage: Pick<Storage, "removeItem">;
};

/** Withdraw this page's measurement before removing its tag or stored assignment. */
export function disablePackMeasurement(
  measurementId: string,
  experiment: string,
  browser: MeasurementBrowser = window as unknown as MeasurementBrowser,
) {
  if (!/^G-[A-Z0-9]+$/.test(measurementId)) return;
  browser[`ga-disable-${measurementId}`] = true;
  browser.gtag?.("consent", "update", { analytics_storage: "denied" });
  browser.document.getElementById("pack-measurement")?.remove();
  try { browser.sessionStorage.removeItem(experiment); } catch { /* Storage may be denied. */ }
  for (const name of ["_ga", `_ga_${measurementId.slice(2)}`]) {
    for (const domain of ["", `; domain=${browser.location.hostname}`, `; domain=.${browser.location.hostname}`]) {
      try { browser.document.cookie = `${name}=; Max-Age=0; path=/${domain}`; } catch { /* Cookie access may be denied. */ }
    }
  }
}
