// Dynamic Expo config — extends app.json and injects secrets from the environment.
// The Google Maps key is read from .env (local) or EAS secrets (cloud builds).
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    config: {
      ...(config.android?.config ?? {}),
      googleMaps: { apiKey: process.env.GOOGLE_MAPS_API_KEY ?? '' },
    },
  },
});
