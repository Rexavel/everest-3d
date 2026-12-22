export function Credits({ imageYear }: { imageYear: number }) {
  return (
    <footer className="credits">
      <p className="notice">Educational only. Not for expedition planning.</p>
      <p>
        Route <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>. Weather{" "}
        <a href="https://open-meteo.com/">Open-Meteo.com</a>.{" "}
        <span className="data-notices">
          <span>Contains modified Copernicus Sentinel data {imageYear}</span>. Terrain{" "}
          <span>
            produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018
            provided under COPERNICUS by the European Union and ESA; all rights reserved
          </span>
          . The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability
          for any use of the Copernicus WorldDEM-30. Forecasts were corrected using the{" "}
          <a href="https://doi.org/10.5281/zenodo.18849098">NGS Mount Everest weather station network</a>, which doesn&apos;t endorse
          this site.
        </span>
      </p>
    </footer>
  );
}
