module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    // Required by Reanimated 4 to compile worklets (e.g. useAnimatedStyle).
    // Must be the last plugin in the list.
    plugins: ["react-native-worklets/plugin"],
  };
};