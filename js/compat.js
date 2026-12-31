// Fonctions récentes absentes de certains iPhone, nécessaires au lecteur PDF.
Promise.withResolvers ||= function () {
  let resolve, reject;
  const promise = new this((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
};
