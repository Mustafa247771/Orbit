// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*", ".expo/*"],
  },
  {
    // React Three Fiber props (<mesh position>, <primitive object>) are not HTML attributes.
    files: [
      "src/components/ui/InteractiveStarField.tsx",
      "src/features/achievements/components/MedalCanvas.tsx",
      "src/features/auth/components/OrbitalGateway.tsx",
      "src/features/globe/components/*.tsx",
      "src/features/globe/screens/EarthScreen.tsx",
      "src/features/profile/components/HelmetAvatar.tsx",
    ],
    rules: {
      "react/no-unknown-property": "off",
    },
  },
]);
