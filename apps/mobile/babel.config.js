module.exports = (api) => {
  api.cache(true);
  // babel-preset-expo adds the Worklets plugin (Reanimated, Gesture Handler) and the React Compiler by itself.
  return { presets: ['babel-preset-expo'] };
};
