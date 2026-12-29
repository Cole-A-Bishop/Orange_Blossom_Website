document.addEventListener('DOMContentLoaded', () => {
  const navToggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Only hide sections for the reveal animation when JS + IntersectionObserver are available.
  if ('IntersectionObserver' in window) {
    const sections = document.querySelectorAll('main .section');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );

    sections.forEach((section) => {
      section.classList.add('reveal');
      observer.observe(section);
    });
  }

  const lightbox = document.getElementById('cert-lightbox');
  const lightboxImage = document.getElementById('cert-lightbox-image');
  const lightboxClose = document.querySelector('.lightbox-close');
  const certImages = document.querySelectorAll('.cert-image');

  if (lightbox && lightboxImage && lightboxClose && certImages.length) {
    let lastFocused = null;

    const openLightbox = (img) => {
      lastFocused = document.activeElement;
      lightboxImage.src = img.src;
      lightboxImage.alt = img.alt;
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      lightboxClose.focus();
    };

    const closeLightbox = () => {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      lightboxImage.src = '';
      document.body.style.overflow = '';
      if (lastFocused) {
        lastFocused.focus();
      }
    };

    certImages.forEach((img) => {
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
      img.setAttribute('aria-label', `Enlarge certificate: ${img.alt}`);

      img.addEventListener('click', () => openLightbox(img));
      img.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openLightbox(img);
        }
      });
    });

    lightboxClose.addEventListener('click', closeLightbox);

    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && lightbox.classList.contains('is-open')) {
        closeLightbox();
      }
    });
  }

  const quoteForm = document.getElementById('quote-form');
  if (quoteForm) {
    const locationInput = document.getElementById('quote-location');
    const hoursInput = quoteForm.elements.namedItem('labor_hours');
    const stateInput = quoteForm.elements.namedItem('service_state');
    const countyInput = quoteForm.elements.namedItem('service_county');
    const countyField = document.getElementById('quote-county-field');
    const calculateButton = document.getElementById('calculate-quote');
    const submitButton = document.getElementById('submit-quote');
    const routeStatus = document.getElementById('quote-route-status');
    const submitStatus = document.getElementById('quote-submit-status');
    const estimatePanel = document.getElementById('quote-estimate');
    const mileageRate = 1;
    const callOutFee = 150;
    const laborRate = 75;
    const includedMiles = 25;
    const origin = 'Fort Eustis Visitors Center, Building 2, Washington Boulevard, Fort Eustis, VA 23604';
    let calculatedRoute = null;
    let googleRoutesPromise = null;
    const configuredFormEndpoint = window.quoteConfig?.formEndpoint || '';
    const googleMapsApiKey = window.quoteConfig?.googleMapsApiKey?.trim() || '';

    const formEndpoint = (() => {
      try {
        const endpoint = new URL(configuredFormEndpoint);
        return endpoint.protocol === 'https:' &&
          endpoint.hostname === 'formspree.io' &&
          /^\/f\/[a-z0-9]+$/i.test(endpoint.pathname)
          ? endpoint.href
          : '';
      } catch (error) {
        return '';
      }
    })();

    if (configuredFormEndpoint && !formEndpoint) {
      console.error('Quote form endpoint must be a valid HTTPS Formspree endpoint.');
    }
    submitButton.disabled = !formEndpoint;
    if (formEndpoint) {
      submitStatus.textContent = googleMapsApiKey
        ? 'Your request will be submitted to our email form provider.'
        : 'Email submission is ready, but Google Maps mileage lookup still needs to be configured.';
    }

    const formatMoney = (amount) =>
      new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);

    const getGoogleRouteClass = () => {
      if (!googleMapsApiKey) {
        return Promise.reject(new Error('Google Maps API key is not configured'));
      }
      if (!googleRoutesPromise) {
        googleRoutesPromise = new Promise((resolve, reject) => {
          if (window.google?.maps?.importLibrary) {
            resolve(window.google.maps);
            return;
          }

          const script = document.createElement('script');
          const scriptUrl = new URL('https://maps.googleapis.com/maps/api/js');
          scriptUrl.searchParams.set('key', googleMapsApiKey);
          scriptUrl.searchParams.set('v', 'weekly');
          scriptUrl.searchParams.set('loading', 'async');
          script.src = scriptUrl.href;
          script.async = true;
          script.onload = () => resolve(window.google.maps);
          script.onerror = () => {
            script.remove();
            reject(new Error('Unable to load the Google Maps JavaScript API'));
          };
          document.head.appendChild(script);
        })
          .then((maps) => maps.importLibrary('routes'))
          .then(({ Route }) => {
            if (!Route || typeof Route.computeRoutes !== 'function') {
              throw new Error('Google Maps Routes library is unavailable');
            }
            return Route;
          })
          .catch((error) => {
            googleRoutesPromise = null;
            throw error;
          });
      }
      return googleRoutesPromise;
    };

    const updateEstimate = () => {
      if (!calculatedRoute) {
        return;
      }

      const hours = Number(hoursInput.value);
      if (!hoursInput.validity.valid || !Number.isFinite(hours) || hours < 1 ||
          !stateInput.validity.valid || (stateInput.value === 'PA' && !countyInput.validity.valid)) {
        estimatePanel.hidden = true;
        quoteForm.elements.namedItem('estimated_labor_tax_rate').value = '';
        quoteForm.elements.namedItem('estimated_labor_tax').value = '';
        quoteForm.elements.namedItem('preliminary_estimate').value = '';
        return;
      }

      const laborAmount = hours * laborRate;
      const laborTaxRate = stateInput.value === 'VA' ? 0 :
        countyInput.value === 'philadelphia' ? 0.08 :
          countyInput.value === 'allegheny' ? 0.07 : 0.06;
      const laborTax = Math.round(laborAmount * laborTaxRate * 100) / 100;
      const mileageFee = Math.max(0, calculatedRoute.miles - includedMiles) * mileageRate;
      const total = callOutFee + laborAmount + laborTax + mileageFee;
      document.getElementById('quote-distance').textContent = `${calculatedRoute.miles.toFixed(1)} miles`;
      document.getElementById('quote-labor').textContent = `${hours} hr × ${formatMoney(laborRate)} = ${formatMoney(laborAmount)}`;
      document.getElementById('quote-labor-tax').textContent = `${(laborTaxRate * 100).toFixed(0)}% = ${formatMoney(laborTax)}`;
      document.getElementById('quote-mileage').textContent = formatMoney(mileageFee);
      document.getElementById('quote-total').textContent = formatMoney(total);
      quoteForm.elements.namedItem('one_way_route_miles').value = calculatedRoute.miles.toFixed(1);
      quoteForm.elements.namedItem('estimated_labor_amount').value = formatMoney(laborAmount);
      quoteForm.elements.namedItem('estimated_labor_tax_rate').value = `${(laborTaxRate * 100).toFixed(0)}%`;
      quoteForm.elements.namedItem('estimated_labor_tax').value = formatMoney(laborTax);
      quoteForm.elements.namedItem('estimated_mileage_fee').value = formatMoney(mileageFee);
      quoteForm.elements.namedItem('preliminary_estimate').value = formatMoney(total);
      estimatePanel.hidden = false;
    };

    locationInput.addEventListener('input', () => {
      calculatedRoute = null;
      estimatePanel.hidden = true;
      routeStatus.textContent = '';
      quoteForm.elements.namedItem('one_way_route_miles').value = '';
      quoteForm.elements.namedItem('estimated_labor_amount').value = '';
      quoteForm.elements.namedItem('estimated_labor_tax_rate').value = '';
      quoteForm.elements.namedItem('estimated_labor_tax').value = '';
      quoteForm.elements.namedItem('estimated_mileage_fee').value = '';
      quoteForm.elements.namedItem('preliminary_estimate').value = '';
    });
    hoursInput.addEventListener('input', updateEstimate);
    stateInput.addEventListener('change', () => {
      const isPennsylvania = stateInput.value === 'PA';
      countyField.hidden = !isPennsylvania;
      countyInput.disabled = !isPennsylvania;
      countyInput.required = isPennsylvania;
      countyInput.value = '';
      updateEstimate();
    });
    countyInput.addEventListener('change', updateEstimate);

    calculateButton.addEventListener('click', async () => {
      if (!locationInput.reportValidity() || !hoursInput.reportValidity() ||
          !stateInput.reportValidity() || !countyInput.reportValidity()) {
        return;
      }

      calculateButton.disabled = true;
      routeStatus.textContent = 'Calculating the Google Maps driving route from Fort Eustis...';
      const address = locationInput.value.trim();
      try {
        const Route = await getGoogleRouteClass();
        const { routes } = await Route.computeRoutes({
          origin,
          destination: address,
          travelMode: 'DRIVING',
          fields: ['distanceMeters'],
        });
        const route = routes?.[0];
        if (!route || !Number.isFinite(route.distanceMeters) || route.distanceMeters < 0) {
          throw new Error('Google Maps did not return a driving route');
        }

        if (address !== locationInput.value.trim()) {
          routeStatus.textContent = 'The service address changed. Calculate the route again.';
          return;
        }
        const miles = Number((route.distanceMeters / 1609.344).toFixed(1));
        calculatedRoute = { address, miles };
        const mapUrl = new URL('https://www.google.com/maps/dir/');
        mapUrl.searchParams.set('api', '1');
        mapUrl.searchParams.set('origin', origin);
        mapUrl.searchParams.set('destination', calculatedRoute.address);
        mapUrl.searchParams.set('travelmode', 'driving');
        const mapLink = document.getElementById('quote-map-link');
        mapLink.href = mapUrl.href;
        routeStatus.textContent = `Google Maps driving distance: ${miles.toFixed(1)} one-way miles.`;
        updateEstimate();
      } catch (error) {
        console.error('Unable to calculate Google Maps mileage.', error);
        routeStatus.textContent = googleMapsApiKey
          ? 'We could not calculate a driving route. Check the full service address and try again, or call/text us for help.'
          : 'Google Maps mileage lookup is not configured yet. Please call or text us to request service.';
      } finally {
        calculateButton.disabled = false;
      }
    });

    quoteForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!quoteForm.reportValidity()) {
        return;
      }
      if (!calculatedRoute || calculatedRoute.address !== locationInput.value.trim()) {
        submitStatus.textContent = 'Calculate the route and estimate before submitting your request.';
        return;
      }
      if (!formEndpoint) {
        submitStatus.textContent =
          'Email submission is not configured yet. Please call or text us to request service.';
        return;
      }
      if (quoteForm.elements.namedItem('_gotcha').value) {
        return;
      }

      submitButton.disabled = true;
      submitStatus.textContent = 'Sending your quote request...';
      try {
        const response = await fetch(formEndpoint, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(quoteForm),
        });
        if (!response.ok) {
          throw new Error(`Quote request failed with status ${response.status}`);
        }
        submitStatus.textContent = 'Your request was sent. We will follow up within one business day.';
        quoteForm.reset();
        countyField.hidden = true;
        countyInput.disabled = true;
        countyInput.required = false;
        calculatedRoute = null;
        estimatePanel.hidden = true;
        routeStatus.textContent = '';
      } catch (error) {
        console.error('Unable to submit the quote request.', error);
        submitStatus.textContent =
          'We could not send your request. Please call or text us, or try again later.';
      } finally {
        submitButton.disabled = !formEndpoint;
      }
    });
  }

  const mapEl = document.getElementById('service-map-canvas');
  if (mapEl && window.L) {
    const map = L.map(mapEl, { scrollWheelZoom: false }).setView([37.1, -76.6], 8);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    fetch('Service Area/service-area-boundaries.geojson')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Boundary request failed with status ${response.status}`);
        }
        return response.json();
      })
      .then((boundaries) => {
        if (!Array.isArray(boundaries.features) || boundaries.features.length !== 15) {
          throw new Error('Expected boundaries for fifteen service-area locations');
        }

        const serviceAreaFeatures = [
          ...boundaries.features.filter((feature) => feature.properties.NAME !== 'Gloucester Point CDP'),
          ...boundaries.features.filter((feature) => feature.properties.NAME === 'Gloucester Point CDP'),
        ];
        const serviceArea = L.geoJSON({ ...boundaries, features: serviceAreaFeatures }, {
          attribution: 'Coverage boundaries: U.S. Census Bureau TIGERweb',
          style: (feature) => ({
            color: '#af5b2b',
            weight: 2,
            fillColor: '#af5b2b',
            fillOpacity: feature.properties.NAME === 'Gloucester Point CDP' ? 0 : 0.16,
          }),
          onEachFeature: (feature, layer) => {
            const cityName = feature.properties.NAME.replace(/ (?:city|town|CDP)$/, '');
            layer.bindPopup(`${cityName}, VA — service area`);
          },
        }).addTo(map);

        map.fitBounds(serviceArea.getBounds(), { padding: [10, 10] });
      })
      .catch((error) => {
        console.error('Unable to load service-area boundaries.', error);
        mapEl.textContent = 'Service-area boundaries are unavailable.';
      });

    const parkNote = document.getElementById('rv-park-note');
    fetch('Service Area/rv-parks.geojson')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`RV park request failed with status ${response.status}`);
        }
        return response.json();
      })
      .then((parks) => {
        if (!Array.isArray(parks.features) || parks.features.length === 0) {
          throw new Error('Expected at least one RV park or RV-friendly campground');
        }
        const hasInvalidFeature = parks.features.some((feature) =>
          !feature.geometry ||
          feature.geometry.type !== 'Point' ||
          !Array.isArray(feature.geometry.coordinates) ||
          feature.geometry.coordinates.length !== 2 ||
          !feature.properties ||
          typeof feature.properties.name !== 'string'
        );
        if (hasInvalidFeature) {
          throw new Error('RV park data contains an invalid map feature');
        }

        const rvParkIcon = new L.Icon.Default({
          iconSize: [20, 33],
          iconAnchor: [10, 33],
          popupAnchor: [0, -29],
          shadowSize: [33, 33],
        });

        L.geoJSON(parks, {
          attribution: 'RV park data: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
          pointToLayer: (feature, latlng) =>
            L.marker(latlng, {
              icon: rvParkIcon,
              title: feature.properties.name,
              alt: feature.properties.name,
            }),
          onEachFeature: (feature, layer) => {
            const popup = document.createElement('div');
            const name = document.createElement('strong');
            name.textContent = feature.properties.name;
            popup.appendChild(name);

            if (feature.properties.website) {
              try {
                const website = new URL(feature.properties.website);
                if (website.protocol === 'http:' || website.protocol === 'https:') {
                  const link = document.createElement('a');
                  link.href = website.href;
                  link.target = '_blank';
                  link.rel = 'noopener noreferrer';
                  link.textContent = 'Visit website';
                  popup.append(document.createElement('br'), link);
                }
              } catch (error) {
                console.warn(`Ignoring invalid website for ${feature.properties.name}.`, error);
              }
            }

            layer.bindPopup(popup);
          },
        }).addTo(map);
      })
      .catch((error) => {
        console.error('Unable to load RV park locations.', error);
        if (parkNote) {
          parkNote.textContent = 'RV park locations could not be loaded.';
        }
      });
  }
});
