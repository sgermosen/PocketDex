module.exports = (api) => {
  api.cache(true);
  // babel-preset-expo adds the Worklets plugin by itself, which Reanimated and Gesture Handler need.
  return { presets: ['babel-preset-expo'] };
};
