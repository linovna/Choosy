const worklets = require("react-native-worklets/jest/resolver");

/** What Reanimated does as it starts, only a phone can: it has another version for elsewhere. */
module.exports = (request, options) => {
  const isStarting = request.endsWith("/initializers") && options.basedir.includes("react-native-reanimated");
  return worklets(request, isStarting ? { ...options, extensions: options.extensions?.filter((extension) => !extension.includes("native")) } : options);
};
